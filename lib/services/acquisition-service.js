// Acquisition service: from a member's suggestion to a book on the shelf (FR-S8, FR-Q2 to FR-Q7, FR-A10).
// Suggestion states and purchase order states are state machines (lib/domain/state-machine.js).
// Receiving an order creates the title and its copies with the Factory, then tells the members who suggested it.
import { acquisitionRepository } from '@/lib/repositories/acquisition-repository';
import { purchaseOrderRepository } from '@/lib/repositories/purchase-order-repository';
import { vendorRepository } from '@/lib/repositories/vendor-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { acquisitionStates, purchaseOrderStates } from '@/lib/domain/state-machine';
import { createCatalogueItem } from '@/lib/domain/factories';
import { auditService } from '@/lib/services/audit-service';
import { notificationService } from '@/lib/services/notification-service';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { requireRole, snapshot } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const OFFICER = ['acquisitions'];
const ADMIN = ['admin'];

/** A purchase order is late when its expected date has passed and it has not arrived. */
function isLate(order, now) {
  return order.state === 'ordered' && new Date(order.expectedDate).getTime() < now.getTime();
}

export const acquisitionService = {
  /** A member suggests a book for purchase (FR-S8). */
  async suggest({ actor, title, author, isbn = '', reason = '' }) {
    await simulateLatency();
    requireRole(actor, ['member']);
    if (!String(title ?? '').trim() || !String(author ?? '').trim()) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter the book title and author.');
    }
    const suggestion = acquisitionRepository.save({
      id: newId('S'),
      suggestedBy: actor.userId,
      title: String(title).trim(),
      author: String(author).trim(),
      isbn: String(isbn).replace(/[-\s]/g, ''),
      reason: String(reason).trim(),
      state: 'suggested',
      duplicateOf: null,
      rejectReason: '',
      orderId: null,
      createdAt: clockService.now().toISOString(),
    });
    return suggestion;
  },

  /** Suggestions. The officer and the admin see all; a member sees their own. */
  async listSuggestions(actor) {
    await simulateLatency();
    requireRole(actor, ['acquisitions', 'admin', 'member']);
    const all = acquisitionRepository.listAll();
    const visible = actor.role === 'member' ? all.filter((s) => s.suggestedBy === actor.userId) : all;
    const users = userRepository.listAll();
    return visible
      .map((s) => ({ ...s, suggestedByName: users.find((u) => u.id === s.suggestedBy)?.fullName ?? '' }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** The officer accepts or rejects a suggestion. A rejection needs a reason (FR-Q2). */
  async review({ actor, suggestionId, accept, reason = '' }) {
    await simulateLatency();
    requireRole(actor, OFFICER);
    const suggestion = acquisitionRepository.listAll().find((s) => s.id === suggestionId);
    if (!suggestion) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That suggestion could not be found.');
    if (!accept && String(reason).trim().length < 5) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Write a reason of at least 5 characters for rejecting.');
    }
    acquisitionStates.assertMove(suggestion.state, accept ? 'accepted' : 'rejected');
    suggestion.state = accept ? 'accepted' : 'rejected';
    suggestion.rejectReason = accept ? '' : String(reason).trim();
    acquisitionRepository.save(suggestion);
    auditService.record({ actor, action: accept ? 'acquisition.accept' : 'acquisition.reject', subject: suggestion.id, detail: suggestion.rejectReason || suggestion.title });
    notificationService.create({
      userId: suggestion.suggestedBy,
      type: 'acquisition_decision',
      message: accept
        ? `Your suggestion "${suggestion.title}" was accepted for purchase.`
        : `Your suggestion "${suggestion.title}" was not accepted: ${suggestion.rejectReason}`,
    });
    return suggestion;
  },

  /** Merges a duplicate suggestion into another one (FR-Q2). */
  async merge({ actor, duplicateId, targetId }) {
    await simulateLatency();
    requireRole(actor, OFFICER);
    const all = acquisitionRepository.listAll();
    const duplicate = all.find((s) => s.id === duplicateId);
    const target = all.find((s) => s.id === targetId);
    if (!duplicate || !target) throw new ServiceError(ErrorCodes.NOT_FOUND, 'Choose two suggestions to merge.');
    if (duplicateId === targetId) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose two different suggestions.');
    acquisitionStates.assertMove(duplicate.state, 'merged');
    duplicate.state = 'merged';
    duplicate.duplicateOf = targetId;
    acquisitionRepository.save(duplicate);
    auditService.record({ actor, action: 'acquisition.merge', subject: duplicateId, detail: `Merged into ${targetId}.` });
    notificationService.create({
      userId: duplicate.suggestedBy,
      type: 'acquisition_decision',
      message: `Your suggestion "${duplicate.title}" was merged with another request for the same book.`,
    });
    return duplicate;
  },

  /** Creates a purchase order. Orders above the approval amount wait for the admin (FR-Q4). */
  async createOrder({ actor, vendorId, suggestionIds = [], title, author = '', isbn = '', quantity, unitPrice, expectedDate, categoryId = 'cat-cs' }) {
    await simulateLatency();
    requireRole(actor, OFFICER);
    const vendor = vendorRepository.listAll().find((v) => v.id === vendorId);
    if (!vendor) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose a vendor.');
    const count = Number(quantity);
    const price = Number(unitPrice);
    if (!Number.isInteger(count) || count < 1) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Quantity must be a whole number, 1 or more.');
    if (!Number.isFinite(price) || price < 0) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter the unit price.');
    if (!expectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(expectedDate)) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose the expected date.');
    if (!String(title ?? '').trim()) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter the book title.');

    const suggestions = acquisitionRepository.listAll().filter((s) => suggestionIds.includes(s.id));
    if (suggestions.some((s) => s.state !== 'accepted')) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only accepted suggestions can be ordered.');
    }

    const total = count * price;
    const needsApproval = total > rulesRepository.get().library.purchaseApprovalAmount;
    const order = purchaseOrderRepository.save({
      id: newId('PO'),
      vendorId,
      vendorName: vendor.name,
      suggestionIds,
      title: String(title).trim(),
      author: String(author).trim(),
      isbn: String(isbn).replace(/[-\s]/g, ''),
      categoryId,
      quantity: count,
      unitPrice: price,
      total,
      expectedDate,
      state: needsApproval ? 'pending_approval' : 'ordered',
      createdBy: actor.userId,
      createdAt: clockService.now().toISOString(),
      receivedAt: null,
      createdTitleId: null,
      approvalNote: '',
    });

    if (!needsApproval) suggestions.forEach((s) => this._markOrdered(s, order.id));
    auditService.record({ actor, action: 'order.create', subject: order.id, detail: `PKR ${total} from ${vendor.name}.` });
    if (needsApproval) {
      userRepository
        .listAll()
        .filter((u) => u.role === 'admin' && u.active)
        .forEach((admin) =>
          notificationService.create({ userId: admin.id, type: 'general', message: `Purchase order ${order.id} (PKR ${total}) needs your approval.` })
        );
    }
    eventBus.emit('order:changed', { id: order.id });
    return order;
  },

  /** Moves an accepted suggestion to ordered, when a purchase order carries it. */
  _markOrdered(suggestion, orderId) {
    const current = acquisitionRepository.listAll().find((s) => s.id === suggestion.id);
    if (!current || current.state !== 'accepted') return;
    current.state = acquisitionStates.assertMove(current.state, 'ordered');
    current.orderId = orderId;
    acquisitionRepository.save(current);
  },

  /** The admin approves or rejects an order above the approval amount (FR-A10). */
  async decideOrder({ actor, orderId, approve, note = '' }) {
    await simulateLatency();
    requireRole(actor, ADMIN);
    const order = purchaseOrderRepository.listAll().find((o) => o.id === orderId);
    if (!order) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That order could not be found.');
    if (approve) {
      purchaseOrderStates.assertMove(order.state, 'approved');
      order.state = 'approved';
      order.state = purchaseOrderStates.assertMove(order.state, 'ordered');
    } else {
      purchaseOrderStates.assertMove(order.state, 'rejected');
      order.state = 'rejected';
    }
    order.approvalNote = String(note ?? '');
    purchaseOrderRepository.save(order);
    if (approve) order.suggestionIds.forEach((id) => this._markOrdered({ id }, order.id));
    auditService.record({ actor, action: approve ? 'order.approve' : 'order.reject', subject: order.id, detail: order.approvalNote || `PKR ${order.total}` });
    notificationService.create({
      userId: order.createdBy,
      type: 'order_decision',
      message: `Purchase order ${order.id} was ${approve ? 'approved' : 'rejected'}.`,
    });
    eventBus.emit('order:changed', { id: order.id });
    return order;
  },

  /**
   * Marks an order as received. The title and its copies are added to the catalogue (FR-Q5),
   * and every member who suggested it is told.
   */
  async markReceived({ actor, orderId }) {
    await simulateLatency();
    requireRole(actor, OFFICER);
    const order = purchaseOrderRepository.listAll().find((o) => o.id === orderId);
    if (!order) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That order could not be found.');
    purchaseOrderStates.assertMove(order.state, 'received');

    const item = createCatalogueItem(
      {
        kind: 'print',
        title: order.title,
        author: order.author || 'Unknown',
        isbn: order.isbn,
        categoryId: order.categoryId,
        price: order.unitPrice,
        copies: order.quantity,
        shelfLocation: 'NEW-1',
      },
      rulesRepository.get().library
    );
    titleRepository.save(item.title);
    item.copies.forEach((copy) => copyRepository.save(copy));

    order.state = 'received';
    order.receivedAt = clockService.now().toISOString();
    order.createdTitleId = item.title.id;
    purchaseOrderRepository.save(order);

    order.suggestionIds.forEach((id) => {
      const s = acquisitionRepository.listAll().find((x) => x.id === id);
      if (!s) return;
      s.state = acquisitionStates.assertMove(s.state, 'received');
      acquisitionRepository.save(s);
      notificationService.create({
        userId: s.suggestedBy,
        type: 'acquisition_decision',
        message: `"${s.title}", the book you suggested, is now in the library.`,
      });
    });

    auditService.record({ actor, action: 'order.receive', subject: order.id, detail: `${order.quantity} copies added as ${item.title.id}.` });
    eventBus.emit('order:changed', { id: order.id });
    eventBus.emit('catalogue:changed', {});
    return order;
  },

  /** Every purchase order, with late flag. Officer and admin. */
  async listOrders(actor) {
    await simulateLatency();
    requireRole(actor, [...OFFICER, ...ADMIN]);
    const now = clockService.now();
    return purchaseOrderRepository
      .listAll()
      .map((o) => ({ ...o, late: isLate(o, now) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /**
   * Flags ordered items whose expected date has passed, and tells the librarians once per order (FR-Q7).
   * Called when the demo clock moves, and when the officer opens the orders page.
   * @returns {number} How many orders were newly flagged.
   */
  flagLateOrders() {
    const now = clockService.now();
    let flagged = 0;
    purchaseOrderRepository.listAll().forEach((order) => {
      if (!isLate(order, now) || order.lateNotified) return;
      const saved = snapshot(order);
      saved.lateNotified = true;
      purchaseOrderRepository.save(saved);
      userRepository
        .listAll()
        .filter((u) => u.role === 'librarian' && u.active)
        .forEach((u) =>
          notificationService.create({
            userId: u.id,
            type: 'order_late',
            message: `Purchase order ${order.id} for "${order.title}" is late. Expected ${order.expectedDate}.`,
          })
        );
      flagged += 1;
    });
    return flagged;
  },

  /** Vendors. Officer manages them (FR-Q6). */
  async listVendors(actor) {
    await simulateLatency();
    requireRole(actor, [...OFFICER, ...ADMIN]);
    return vendorRepository.listAll();
  },

  async saveVendor({ actor, id = null, name, contact = '' }) {
    await simulateLatency();
    requireRole(actor, OFFICER);
    const clean = String(name ?? '').trim();
    if (!clean) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter the vendor name.');
    const vendor = vendorRepository.save({
      id: id ?? newId('V'),
      name: clean,
      contact: String(contact).trim(),
      createdAt: clockService.now().toISOString(),
    });
    auditService.record({ actor, action: 'vendor.save', subject: vendor.id, detail: clean });
    return vendor;
  },

  /** Spending by vendor and by month, from orders that are ordered or received (FR-Q6). */
  async spending(actor) {
    await simulateLatency();
    requireRole(actor, [...OFFICER, ...ADMIN]);
    const orders = purchaseOrderRepository.listAll().filter((o) => ['ordered', 'received'].includes(o.state));
    const byVendor = new Map();
    const byMonth = new Map();
    orders.forEach((o) => {
      byVendor.set(o.vendorName, (byVendor.get(o.vendorName) ?? 0) + o.total);
      const month = o.createdAt.slice(0, 7);
      byMonth.set(month, (byMonth.get(month) ?? 0) + o.total);
    });
    return {
      byVendor: [...byVendor.entries()].map(([vendor, total]) => ({ vendor, total })),
      byMonth: [...byMonth.entries()].map(([month, total]) => ({ month, total })).sort((a, b) => a.month.localeCompare(b.month)),
    };
  },
};
