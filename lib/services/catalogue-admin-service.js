// Catalogue admin service: titles, copies, repairs, withdrawals and JSON import (FR-L2, FR-L11).
// The Factory makes new titles and copies. The copy state machine decides which status changes are allowed.
import { titleRepository } from '@/lib/repositories/title-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { loanRepository } from '@/lib/repositories/loan-repository';
import { reservationRepository } from '@/lib/repositories/reservation-repository';
import { categoryRepository } from '@/lib/repositories/category-repository';
import { ebookRepository } from '@/lib/repositories/ebook-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { createCatalogueItem } from '@/lib/domain/factories';
import { copyStates } from '@/lib/domain/state-machine';
import { auditService } from '@/lib/services/audit-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

/** Checks an ISBN-13 (digits only, with the check digit). */
export function isValidIsbn13(value) {
  const digits = String(value ?? '').replace(/[-\s]/g, '');
  if (!/^\d{13}$/.test(digits)) return false;
  const sum = [...digits].reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return sum % 10 === 0;
}

export const catalogueAdminService = {
  /** Creates a print title with its copies, or a digital title with its e-book resource (Factory). */
  async createItem(actor, data) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    if (!categoryRepository.listAll().some((c) => c.id === data.categoryId)) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose a category.');
    }
    const item = createCatalogueItem(data, rulesRepository.get().library);
    titleRepository.save(item.title);
    item.copies.forEach((copy) => copyRepository.save(copy));
    if (item.ebook) {
      ebookRepository.save(item.ebook);
    }
    auditService.record({ actor, action: 'catalogue.create', subject: item.title.id, detail: `${item.title.format}: ${item.title.title}` });
    return item.title;
  },

  /** Updates a title's details (not its copies). */
  async updateTitle(actor, titleId, fields) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const title = titleRepository.listAll().find((t) => t.id === titleId);
    if (!title) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That title could not be found.');
    ['title', 'author', 'isbn', 'categoryId', 'description'].forEach((key) => {
      if (fields[key] !== undefined) title[key] = String(fields[key]).trim();
    });
    if (fields.price !== undefined) title.price = Math.max(0, Number(fields.price) || 0);
    titleRepository.save(title);
    auditService.record({ actor, action: 'catalogue.update', subject: titleId, detail: 'Details changed.' });
    return title;
  },

  /** Removes a title. Refused while any copy is on loan or any reservation is open. */
  async removeTitle(actor, titleId) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const copies = copyRepository.listAll().filter((c) => c.titleId === titleId);
    if (copies.some((c) => c.status === 'on_loan')) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'A copy of this title is on loan. Return it first.');
    }
    if (loanRepository.listAll().some((l) => l.titleId === titleId && l.state === 'active')) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'This title has active loans.');
    }
    if (reservationRepository.listAll().some((r) => r.titleId === titleId && ['queued', 'held'].includes(r.state))) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'This title has open reservations.');
    }
    copies.forEach((c) => copyRepository.remove(c.id));
    titleRepository.remove(titleId);
    auditService.record({ actor, action: 'catalogue.remove', subject: titleId, detail: `${copies.length} copies removed.` });
  },

  /** Adds one more physical copy to a print title (inventory change, FR-A8). */
  async addCopy(actor, titleId, { shelfLocation = 'NEW-1', condition = 'Good' } = {}) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const title = titleRepository.listAll().find((t) => t.id === titleId);
    if (!title) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That title could not be found.');
    if (title.format === 'digital') throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Digital titles have no physical copies.');
    if (!['Good', 'Damaged'].includes(condition)) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose a condition.');
    const copy = {
      id: newId('C'),
      titleId,
      barcode: `LIB-${newId('').slice(0, 8)}`,
      condition,
      shelfLocation: String(shelfLocation).trim() || 'NEW-1',
      status: condition === 'Damaged' ? 'damaged' : 'available',
    };
    copyRepository.save(copy);
    auditService.record({ actor, action: 'copy.add', subject: copy.barcode, detail: `Added to ${title.title}.` });
    return copy;
  },

  /** A repaired copy goes back on the shelf (damaged to available, condition Good). */
  async repairCopy(actor, copyId) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const copy = copyRepository.listAll().find((c) => c.id === copyId);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
    copy.status = copyStates.assertMove(copy.status, 'available');
    copy.condition = 'Good';
    copyRepository.save(copy);
    auditService.record({ actor, action: 'copy.repair', subject: copy.barcode, detail: 'Back on the shelf.' });
    return copy;
  },

  /** A copy leaves the library for good. */
  async withdrawCopy(actor, copyId) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const copy = copyRepository.listAll().find((c) => c.id === copyId);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
    copy.status = copyStates.assertMove(copy.status, 'withdrawn');
    copyRepository.save(copy);
    auditService.record({ actor, action: 'copy.withdraw', subject: copy.barcode, detail: 'Withdrawn.' });
    return copy;
  },

  /**
   * Imports titles from a JSON array. Each row is checked on its own. Good rows are saved, bad rows are listed with the reason.
   * Row shape: { title, author, isbn (ISBN-13), categoryId, publishedYear, price, copies, shelfLocation }.
   * @returns {Promise<{accepted:number, rejected:Array<{row:number, title:string, reason:string}>}>}
   */
  async importTitles(actor, jsonText) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    let rows;
    try {
      rows = JSON.parse(String(jsonText));
    } catch {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'The file is not valid JSON.');
    }
    if (!Array.isArray(rows)) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'The JSON must be an array of books.');

    const categories = categoryRepository.listAll();
    const existingIsbns = new Set(titleRepository.listAll().map((t) => t.isbn.replace(/[-\s]/g, '')));
    const accepted = [];
    const rejected = [];

    rows.forEach((row, index) => {
      const number = index + 1;
      const name = row?.title ?? '(no title)';
      if (!row?.title || !row?.author) return rejected.push({ row: number, title: name, reason: 'Title and author are required.' });
      if (!isValidIsbn13(row.isbn)) return rejected.push({ row: number, title: name, reason: 'ISBN-13 is not valid.' });
      const isbn = String(row.isbn).replace(/[-\s]/g, '');
      if (existingIsbns.has(isbn)) return rejected.push({ row: number, title: name, reason: 'This ISBN is already in the catalogue.' });
      if (!categories.some((c) => c.id === row.categoryId)) return rejected.push({ row: number, title: name, reason: 'Category does not exist.' });
      existingIsbns.add(isbn);
      accepted.push({ ...row, isbn, kind: 'print' });
    });

    accepted.forEach((row) => {
      const item = createCatalogueItem(row, rulesRepository.get().library);
      titleRepository.save(item.title);
      item.copies.forEach((copy) => copyRepository.save(copy));
    });

    auditService.record({
      actor,
      action: 'catalogue.import',
      subject: 'import',
      detail: `${accepted.length} accepted, ${rejected.length} rejected.`,
    });
    return { accepted: accepted.length, rejected };
  },
};
