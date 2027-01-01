// Concrete commands for circulation: issue, return and renew (Command pattern, brief Section 6).
// Each command takes a snapshot of every record it changes. undo() restores those snapshots.
// canUndo() refuses an undo when the world has moved on (the copy was handed to the next member,
// or a fine was paid), so an undo can never leave the data half-reverted.
import { Command } from '@/lib/domain/command';
import { loanRepository } from '@/lib/repositories/loan-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { fineRepository } from '@/lib/repositories/fine-repository';
import { reservationRepository } from '@/lib/repositories/reservation-repository';
import { auditService } from '@/lib/services/audit-service';
import { snapshot } from '@/lib/security/permissions';

export class IssueBookCommand extends Command {
  /**
   * @param {object} p
   * @param {object} p.loan        The new loan record.
   * @param {object} p.copy        The copy being issued (its status becomes on_loan).
   * @param {object|null} p.reservation A held reservation for this member, collected by this issue.
   * @param {object} p.actor       The librarian's session.
   */
  constructor({ loan, copy, reservation, actor }) {
    super(`Issue "${copy.barcode}"`);
    this.loan = loan;
    this.copy = copy;
    this.reservation = reservation;
    this.actor = actor;
    this.before = { copy: snapshot(copy), reservation: snapshot(reservation) };
  }

  execute() {
    loanRepository.save(this.loan);
    this.copy.status = 'on_loan';
    copyRepository.save(this.copy);
    if (this.reservation) {
      this.reservation.state = 'collected';
      reservationRepository.save(this.reservation);
    }
    auditService.record({
      actor: this.actor,
      action: 'loan.issue',
      subject: this.loan.id,
      detail: `Issued ${this.copy.barcode} to ${this.loan.memberId}, due ${this.loan.dueAt.slice(0, 10)}.`,
    });
    return this.loan;
  }

  canUndo() {
    const current = copyRepository.listAll().find((c) => c.id === this.copy.id);
    return current?.status === 'on_loan';
  }

  undo() {
    loanRepository.remove(this.loan.id);
    copyRepository.save(this.before.copy);
    if (this.before.reservation) reservationRepository.save(this.before.reservation);
    auditService.record({ actor: this.actor, action: 'loan.undo', subject: this.loan.id, detail: 'Undid an issue.' });
  }
}

export class ReturnBookCommand extends Command {
  /**
   * @param {object} p
   * @param {object} p.loan      The active loan (becomes returned).
   * @param {object} p.copy      The copy (becomes available, or damaged when it came back damaged).
   * @param {object|null} p.fine A fine created by this return, or null when the book was on time.
   * @param {object} p.actor
   */
  constructor({ loan, copy, fine, actor }) {
    super(`Return "${copy.barcode}"`);
    this.loan = loan;
    this.copy = copy;
    this.fine = fine;
    this.actor = actor;
    this.before = { loan: snapshot(loan), copy: snapshot(copy) };
    this.afterStatus = null;
  }

  execute() {
    this.loan.state = 'returned';
    this.loan.returnedAt = new Date().toISOString();
    loanRepository.save(this.loan);

    this.afterStatus = this.copy.condition === 'Damaged' ? 'damaged' : 'available';
    this.copy.status = this.afterStatus;
    copyRepository.save(this.copy);

    if (this.fine) fineRepository.save(this.fine);
    auditService.record({
      actor: this.actor,
      action: 'loan.return',
      subject: this.loan.id,
      detail: `Returned ${this.copy.barcode} in ${this.copy.condition} condition.${this.fine ? ` Fine PKR ${this.fine.amount}.` : ''}`,
    });
    return this.loan;
  }

  /** Refused once the copy was handed on (held) or the fine was paid. */
  canUndo() {
    const current = copyRepository.listAll().find((c) => c.id === this.copy.id);
    if (current?.status !== this.afterStatus) return false;
    if (this.fine) {
      const stored = fineRepository.listAll().find((f) => f.id === this.fine.id);
      if (stored && stored.paidAmount > 0) return false;
    }
    return true;
  }

  undo() {
    loanRepository.save(this.before.loan);
    copyRepository.save(this.before.copy);
    if (this.fine) fineRepository.remove(this.fine.id);
    auditService.record({ actor: this.actor, action: 'loan.undo', subject: this.loan.id, detail: 'Undid a return.' });
  }
}

export class RenewLoanCommand extends Command {
  /**
   * @param {object} p
   * @param {object} p.loan     The active loan (its due date moves forward).
   * @param {string} p.newDueAt ISO date of the new due date.
   * @param {object} p.actor
   */
  constructor({ loan, newDueAt, actor }) {
    super(`Renew loan ${loan.id}`);
    this.loan = loan;
    this.newDueAt = newDueAt;
    this.actor = actor;
    this.before = snapshot(loan);
  }

  execute() {
    this.loan.dueAt = this.newDueAt;
    this.loan.renewals += 1;
    this.loan.dueSoonNotified = false;
    loanRepository.save(this.loan);
    auditService.record({
      actor: this.actor,
      action: 'loan.renew',
      subject: this.loan.id,
      detail: `Renewed. New due date ${this.newDueAt.slice(0, 10)}.`,
    });
    return this.loan;
  }

  canUndo() {
    const stored = loanRepository.listAll().find((l) => l.id === this.loan.id);
    return stored?.dueAt === this.newDueAt;
  }

  undo() {
    loanRepository.save(this.before);
    auditService.record({ actor: this.actor, action: 'loan.undo', subject: this.loan.id, detail: 'Undid a renewal.' });
  }
}
