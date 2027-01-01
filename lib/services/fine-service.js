// Fine service: fines, payments with receipts, and waiver requests (briefs FR-L8, FR-L10, FR-A7, FR-S6).
// Fines are created by the circulation service (return and lost flows). This service records payments and decisions.
import { fineRepository } from '@/lib/repositories/fine-repository';
import { paymentRepository } from '@/lib/repositories/payment-repository';
import { waiverRepository } from '@/lib/repositories/waiver-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { waiverStates } from '@/lib/domain/state-machine';
import { auditService } from '@/lib/services/audit-service';
import { notificationService } from '@/lib/services/notification-service';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';
import { newId } from '@/lib/utils/ids';

/** Amount still owed on one fine. Waived and paid fines owe nothing. */
export function owedOn(fine) {
  if (fine.status !== 'unpaid') return 0;
  return Math.max(0, fine.amount - (fine.paidAmount ?? 0));
}

/** Total owed by one member across all unpaid fines. Used by the issue checks. */
export function outstandingTotal(memberId) {
  return fineRepository
    .listAll()
    .filter((f) => f.memberId === memberId)
    .reduce((sum, f) => sum + owedOn(f), 0);
}

export const fineService = {
  /**
   * Creates a fine. Called by the circulation service only.
   * @param {object} p { memberId, loanId, copyId, titleId, reason, amount, lines, breakdown }
   */
  createFine(p) {
    const fine = {
      id: newId('F'),
      memberId: p.memberId,
      loanId: p.loanId,
      copyId: p.copyId,
      titleId: p.titleId,
      reason: p.reason,
      amount: p.amount,
      paidAmount: 0,
      status: 'unpaid',
      lines: p.lines,
      breakdown: p.breakdown ?? null,
      createdAt: clockService.now().toISOString(),
    };
    fineRepository.save(fine);
    notificationService.create({
      userId: fine.memberId,
      type: 'fine_added',
      message: `A fine of PKR ${fine.amount} was added (${fine.reason}). Pay it at the desk.`,
    });
    return fine;
  },

  /** @returns {Promise<Array>} One member's fines with owed amounts and waiver status, newest first. */
  async listForMember(actor, memberId) {
    await simulateLatency();
    requireRole(actor, ['member', 'librarian']);
    if (actor.role === 'member' && actor.userId !== memberId) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'You can only see your own fines.');
    }
    const waivers = waiverRepository.listAll();
    return fineRepository
      .listAll()
      .filter((f) => f.memberId === memberId)
      .map((f) => ({
        ...f,
        owed: owedOn(f),
        waiver: waivers.filter((w) => w.fineId === f.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /**
   * Records a payment from a member and applies it to their oldest unpaid fines first.
   * @returns {Promise<object>} A receipt: number, member, lines paid, total, balance left.
   */
  async recordPayment({ actor, memberId, amount }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const paid = Number(amount);
    if (!Number.isFinite(paid) || paid <= 0) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter an amount greater than zero.');
    }

    const unpaid = fineRepository
      .listAll()
      .filter((f) => f.memberId === memberId && owedOn(f) > 0)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const owed = unpaid.reduce((sum, f) => sum + owedOn(f), 0);
    if (unpaid.length === 0) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This member has no fines to pay.');
    }
    if (paid > owed) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, `The member owes PKR ${owed}. Enter no more than that.`);
    }

    let remaining = paid;
    const applied = [];
    for (const fine of unpaid) {
      if (remaining <= 0) break;
      const part = Math.min(remaining, owedOn(fine));
      fine.paidAmount = (fine.paidAmount ?? 0) + part;
      if (owedOn(fine) === 0) fine.status = 'paid';
      fineRepository.save(fine);
      applied.push({ fineId: fine.id, reason: fine.reason, amount: part });
      remaining -= part;
    }

    const member = userRepository.listAll().find((u) => u.id === memberId);
    const receipt = {
      id: newId('P'),
      receiptNo: `RCPT-${newId('').slice(0, 8)}`,
      memberId,
      memberName: member?.fullName ?? memberId,
      amount: paid,
      applied,
      balanceLeft: owed - paid,
      cashier: actor.userId,
      createdAt: clockService.now().toISOString(),
    };
    paymentRepository.save(receipt);
    auditService.record({ actor, action: 'fine.payment', subject: receipt.receiptNo, detail: `PKR ${paid} from ${memberId}.` });
    notificationService.create({
      userId: memberId,
      type: 'fine_paid',
      message: `PKR ${paid} paid. Receipt ${receipt.receiptNo}. Balance PKR ${receipt.balanceLeft}.`,
    });
    eventBus.emit('fine:changed', { memberId });
    return receipt;
  },

  /** @returns {Promise<Array>} Payments with receipts, newest first. Librarian and admin. */
  async listPayments(actor) {
    await simulateLatency();
    requireRole(actor, ['librarian', 'admin']);
    return paymentRepository.listAll().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** The librarian asks the admin to waive a fine, with a reason (FR-L10). */
  async requestWaiver({ actor, fineId, reason }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const text = String(reason ?? '').trim();
    if (text.length < 5) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Write a reason of at least 5 characters.');
    }
    const fine = fineRepository.listAll().find((f) => f.id === fineId);
    if (!fine) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That fine could not be found.');
    if (owedOn(fine) === 0) throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This fine is already settled.');
    const pending = waiverRepository.listAll().some((w) => w.fineId === fineId && w.state === 'pending');
    if (pending) throw new ServiceError(ErrorCodes.CONFLICT, 'A waiver for this fine is already waiting for the admin.');

    const waiver = {
      id: newId('W'),
      fineId,
      memberId: fine.memberId,
      requestedBy: actor.userId,
      reason: text,
      state: 'pending',
      decidedBy: null,
      decisionNote: '',
      createdAt: clockService.now().toISOString(),
    };
    waiverRepository.save(waiver);
    auditService.record({ actor, action: 'waiver.request', subject: fineId, detail: text });
    userRepository
      .listAll()
      .filter((u) => u.role === 'admin' && u.active)
      .forEach((admin) =>
        notificationService.create({
          userId: admin.id,
          type: 'general',
          message: `A waiver of PKR ${owedOn(fine)} is waiting for your decision.`,
        })
      );
    return waiver;
  },

  /** @returns {Promise<Array>} Waiver requests. The admin sees all; the librarian sees their own. */
  async listWaivers(actor) {
    await simulateLatency();
    requireRole(actor, ['admin', 'librarian']);
    const all = waiverRepository.listAll();
    const visible = actor.role === 'admin' ? all : all.filter((w) => w.requestedBy === actor.userId);
    const fines = fineRepository.listAll();
    const titles = titleRepository.listAll();
    return visible
      .map((w) => {
        const fine = fines.find((f) => f.id === w.fineId);
        return {
          ...w,
          fineAmount: fine?.amount ?? 0,
          fineOwed: fine ? owedOn(fine) : 0,
          fineReason: fine?.reason ?? '',
          titleName: titles.find((t) => t.id === fine?.titleId)?.title ?? '',
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** Admin decides a waiver. Approving waives the fine. Every decision is in the audit log. */
  async decideWaiver({ actor, waiverId, approve, note = '' }) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const waiver = waiverRepository.listAll().find((w) => w.id === waiverId);
    if (!waiver) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That waiver request could not be found.');

    const target = approve ? 'approved' : 'rejected';
    waiverStates.assertMove(waiver.state, target);
    waiver.state = target;
    waiver.decidedBy = actor.userId;
    waiver.decisionNote = String(note ?? '');
    waiverRepository.save(waiver);

    if (approve) {
      const fine = fineRepository.listAll().find((f) => f.id === waiver.fineId);
      if (fine) {
        fine.status = 'waived';
        fineRepository.save(fine);
      }
    }

    auditService.record({
      actor,
      action: approve ? 'waiver.approve' : 'waiver.reject',
      subject: waiver.fineId,
      detail: waiver.decisionNote || (approve ? 'Approved.' : 'Rejected.'),
    });
    notificationService.create({
      userId: waiver.memberId,
      type: 'waiver_decided',
      message: approve ? 'Your fine has been waived by the admin.' : 'The admin did not approve the fine waiver.',
    });
    eventBus.emit('fine:changed', { memberId: waiver.memberId });
    return waiver;
  },
};
