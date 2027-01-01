// Circulation service: the Facade for the borrowing lifecycle (Design Patterns slide 7).
// One call issues a book. It runs the Chain of Responsibility checks, then a Command, then the notices.
// Screens call this service only. It never touches repositories, commands or checks directly.
//
// Business rules enforced here (brief section 5):
//  - limits per member type, unpaid fines above the threshold, and reservation priority on issue
//  - fine = (days late - grace days) x rate, capped (Strategy, chosen by member type)
//  - a renewal is refused when the title is reserved, the renewal limit is reached, or the loan is overdue
//  - a lost copy charges the book price plus the processing fee (Decorator)
//  - a copy can never be on loan to two members (copy state machine + issue checks)

import { loanRepository } from '@/lib/repositories/loan-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { reservationRepository } from '@/lib/repositories/reservation-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { loanStates, copyStates } from '@/lib/domain/state-machine';
import { buildIssueChain, evaluateIssueChecks } from '@/lib/domain/issue-checks';
import { fineStrategyFor } from '@/lib/domain/fine-strategies';
import { lostBookCharge } from '@/lib/domain/charges';
import { commandHistory } from '@/lib/domain/command';
import { IssueBookCommand, ReturnBookCommand, RenewLoanCommand } from '@/lib/commands/circulation-commands';
import { fineService, outstandingTotal } from '@/lib/services/fine-service';
import { reservationService } from '@/lib/services/reservation-service';
import { notificationService } from '@/lib/services/notification-service';
import { auditService } from '@/lib/services/audit-service';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { formatDate } from '@/lib/utils/format';
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_RESERVATION = ['queued', 'held'];

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function daysBetween(from, to) {
  return Math.floor((to.getTime() - from.getTime()) / DAY_MS);
}

function memberTypeOf(member) {
  const types = rulesRepository.get().memberTypes;
  return types.find((type) => type.id === member?.memberType) ?? null;
}

function titleOf(titleId) {
  return titleRepository.listAll().find((t) => t.id === titleId);
}

/** The open loan on one copy, or null. */
function activeLoanForCopy(copyId) {
  return loanRepository.listAll().find((l) => l.copyId === copyId && l.state === 'active') ?? null;
}

/** Everything the issue checks need, gathered once. Shared by issue() and the read-only preview. */
function issueContext(copyId, memberId) {
  const copy = copyRepository.listAll().find((c) => c.id === copyId);
  if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
  const member = userRepository.listAll().find((u) => u.id === memberId) ?? null;
  const memberType = memberTypeOf(member);
  const library = rulesRepository.get().library;
  const reservations = reservationRepository.listAll();
  const context = {
    member,
    memberType,
    copy,
    activeLoanCount: loanRepository.listAll().filter((l) => l.memberId === memberId && l.state === 'active').length,
    unpaidTotal: outstandingTotal(memberId),
    threshold: library.unpaidFineThreshold,
    heldForMemberId: reservations.find((r) => r.copyId === copyId && r.state === 'held')?.memberId ?? null,
    queueAheadOfMember: reservations.some((r) => r.titleId === copy.titleId && r.state === 'queued' && r.memberId !== memberId),
  };
  return { copy, memberType, reservations, context };
}

export const circulationService = {
  /**
   * Read-only checklist for the desk: every issue rule with pass or fail. Nothing is saved.
   * @returns {Promise<Array<{label: string, ok: boolean, reason: string|null}>>}
   */
  async previewIssue({ actor, copyId, memberId }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    if (!memberId) return [];
    return evaluateIssueChecks(issueContext(copyId, memberId).context);
  },

  /** Read-only: what a return would charge today. */
  async previewReturn({ actor, copyId }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const loan = activeLoanForCopy(copyId);
    if (!loan) return null;
    const now = clockService.now();
    const memberType = memberTypeOf(userRepository.listAll().find((u) => u.id === loan.memberId));
    const result = fineStrategyFor(memberType, rulesRepository.get().library).calculate(Math.max(0, daysBetween(new Date(loan.dueAt), now)));
    return { loan, ...result };
  },

  /** Read-only: the renewal rules for one loan, each with pass or fail. */
  async previewRenew({ actor, loanId }) {
    await simulateLatency();
    requireRole(actor, ['librarian', 'member']);
    const loan = loanRepository.listAll().find((l) => l.id === loanId);
    if (!loan) return [];
    const memberType = memberTypeOf(userRepository.listAll().find((u) => u.id === loan.memberId));
    const now = clockService.now();
    const reserved = reservationRepository.listAll().some((r) => r.titleId === loan.titleId && OPEN_RESERVATION.includes(r.state));
    return [
      { label: 'Not overdue', ok: new Date(loan.dueAt).getTime() >= now.getTime() },
      { label: `Renewals used: ${loan.renewals} of ${memberType.renewalLimit}`, ok: loan.renewals < memberType.renewalLimit },
      { label: 'No one else has reserved the title', ok: !reserved },
    ];
  },

  /** Every copy in the library with its loan and hold, for the desk tray. Librarian only. */
  async listDeskCopies(actor) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const titles = titleRepository.listAll();
    const users = userRepository.listAll();
    const loans = loanRepository.listAll().filter((l) => l.state === 'active');
    const holds = reservationRepository.listAll().filter((r) => r.state === 'held');
    return copyRepository
      .listAll()
      .filter((c) => c.status !== 'withdrawn')
      .map((c) => {
        const loan = loans.find((l) => l.copyId === c.id) ?? null;
        const hold = holds.find((r) => r.copyId === c.id) ?? null;
        const title = titles.find((t) => t.id === c.titleId);
        const nameOf = (id) => users.find((u) => u.id === id)?.fullName ?? '';
        return {
          id: c.id,
          barcode: c.barcode,
          titleId: c.titleId,
          titleName: title?.title ?? c.titleId,
          coverColor: title?.coverColor ?? '#6b2737',
          status: c.status,
          loan: loan ? { id: loan.id, memberId: loan.memberId, memberName: nameOf(loan.memberId), dueAt: loan.dueAt, renewals: loan.renewals } : null,
          heldFor: hold ? nameOf(hold.memberId) : null,
        };
      });
  },

  /**
   * Issues a copy to a member. Librarian only.
   * @throws {ServiceError} NOT_ALLOWED when a check refuses, with the reason from that check.
   */
  async issue({ actor, copyId, memberId }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);

    const { copy, memberType, reservations, context } = issueContext(copyId, memberId);

    // Chain of Responsibility: each check may refuse with a reason.
    buildIssueChain().handle(context);

    const now = clockService.now();
    const loan = {
      id: newId('L'),
      memberId,
      copyId,
      titleId: copy.titleId,
      state: 'active',
      issuedAt: now.toISOString(),
      dueAt: addDays(now, memberType.loanDays).toISOString(),
      returnedAt: null,
      renewals: 0,
      dueSoonNotified: false,
      overdueNotified: false,
    };

    const reservation =
      reservations.find((r) => r.copyId === copyId && r.state === 'held' && r.memberId === memberId) ?? null;

    // Command: runs the issue and keeps a way back.
    commandHistory.run(new IssueBookCommand({ loan, copy, reservation, actor }));

    const title = titleOf(copy.titleId);
    notificationService.create({
      userId: memberId,
      type: 'loan_issued',
      message: `"${title?.title}" is issued to you. Due ${formatDate(loan.dueAt)}.`,
    });
    eventBus.emit('loan:changed', { memberId });
    eventBus.emit('reservation:changed', { titleId: copy.titleId });
    return { loan, title: title?.title ?? '' };
  },

  /**
   * Checks in a returned copy. Calculates the fine with the member type's strategy.
   * A damaged return puts the copy on the repair shelf. Otherwise the next member in the queue gets it.
   */
  async returnCopy({ actor, copyId, condition = 'Good' }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    if (!['Good', 'Damaged'].includes(condition)) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Condition must be Good or Damaged.');
    }

    const copy = copyRepository.listAll().find((c) => c.id === copyId);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
    if (copy.status !== 'on_loan') {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only a copy that is on loan can be returned.');
    }
    const loan = activeLoanForCopy(copyId);
    if (!loan) throw new ServiceError(ErrorCodes.NOT_FOUND, 'No active loan was found for this copy.');

    const now = clockService.now();
    const rules = rulesRepository.get();
    const memberType = memberTypeOf(userRepository.listAll().find((u) => u.id === loan.memberId));
    const result = fineStrategyFor(memberType, rules.library).calculate(Math.max(0, daysBetween(new Date(loan.dueAt), now)));

    const fine =
      result.amount > 0
        ? fineService.createFine({
            memberId: loan.memberId,
            loanId: loan.id,
            copyId,
            titleId: loan.titleId,
            reason: 'overdue',
            amount: result.amount,
            lines: [
              {
                label: `${result.chargeableDays} chargeable day(s) at PKR ${result.rate} a day (${result.graceDays} grace day(s))`,
                amount: result.amount,
              },
            ],
            breakdown: result,
          })
        : null;

    copy.condition = condition;
    commandHistory.run(new ReturnBookCommand({ loan, copy, fine, actor }));

    if (copy.status === 'available') reservationService.offerNextFor(copy.titleId);

    const title = titleOf(loan.titleId);
    notificationService.create({
      userId: loan.memberId,
      type: 'loan_returned',
      message: `"${title?.title}" was returned${fine ? `. A fine of PKR ${fine.amount} was added` : ''}.`,
    });
    eventBus.emit('loan:changed', { memberId: loan.memberId });
    return { loan, fine, breakdown: result, copyStatus: copy.status };
  },

  /**
   * Renews a loan. A member renews their own loan, a librarian renews any loan.
   * Refused when overdue, at the renewal limit, or when another member has reserved the title (FR-L6).
   */
  async renew({ actor, loanId }) {
    await simulateLatency();
    requireRole(actor, ['member', 'librarian']);
    const loan = loanRepository.listAll().find((l) => l.id === loanId);
    if (!loan) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That loan could not be found.');
    if (actor.role === 'member' && loan.memberId !== actor.userId) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'You can only renew your own loans.');
    }
    if (loan.state !== 'active') {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only an active loan can be renewed.');
    }

    const now = clockService.now();
    if (new Date(loan.dueAt).getTime() < now.getTime()) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This loan is overdue. Return it and pay the fine first.');
    }
    const memberType = memberTypeOf(userRepository.listAll().find((u) => u.id === loan.memberId));
    if (loan.renewals >= memberType.renewalLimit) {
      throw new ServiceError(
        ErrorCodes.NOT_ALLOWED,
        `The renewal limit for ${memberType.label} is ${memberType.renewalLimit}. This loan has reached it.`
      );
    }
    const reserved = reservationRepository
      .listAll()
      .some((r) => r.titleId === loan.titleId && OPEN_RESERVATION.includes(r.state));
    if (reserved) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Another member has reserved this title, so it cannot be renewed.');
    }

    const newDue = addDays(new Date(loan.dueAt), memberType.loanDays).toISOString();
    commandHistory.run(new RenewLoanCommand({ loan, newDueAt: newDue, actor }));
    notificationService.create({
      userId: loan.memberId,
      type: 'loan_renewed',
      message: `"${titleOf(loan.titleId)?.title}" is renewed. New due date ${formatDate(newDue)}.`,
    });
    eventBus.emit('loan:changed', { memberId: loan.memberId });
    return loan;
  },

  /**
   * Marks a copy as lost. If it is on loan, the loan ends and the member is charged the book price plus the
   * processing fee (brief FR-L9). Librarian only.
   */
  async markLost({ actor, copyId }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const copy = copyRepository.listAll().find((c) => c.id === copyId);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
    copyStates.assertMove(copy.status, 'lost');

    const loan = activeLoanForCopy(copyId);
    let fine = null;
    if (loan) {
      loanStates.assertMove(loan.state, 'lost');
      loan.state = 'lost';
      loanRepository.save(loan);
      const title = titleOf(copy.titleId);
      const charge = lostBookCharge(title, rulesRepository.get().library);
      fine = fineService.createFine({
        memberId: loan.memberId,
        loanId: loan.id,
        copyId,
        titleId: copy.titleId,
        reason: 'lost',
        amount: charge.total(),
        lines: charge.lines(),
        breakdown: null,
      });
    }

    copy.status = copyStates.assertMove(copy.status, 'lost');
    copyRepository.save(copy);
    auditService.record({ actor, action: 'copy.lost', subject: copy.barcode, detail: fine ? `Charged PKR ${fine.amount}.` : 'On shelf.' });
    eventBus.emit('loan:changed', { memberId: loan?.memberId ?? null });
    return { copy, fine };
  },

  /** Marks a copy on the shelf as damaged. A copy on loan must be returned first. Librarian only. */
  async markDamaged({ actor, copyId }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const copy = copyRepository.listAll().find((c) => c.id === copyId);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
    if (copy.status === 'on_loan') {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Return the copy first, then mark it damaged.');
    }
    copy.status = copyStates.assertMove(copy.status, 'damaged');
    copy.condition = 'Damaged';
    copyRepository.save(copy);
    auditService.record({ actor, action: 'copy.damaged', subject: copy.barcode, detail: 'Marked damaged.' });
    return copy;
  },

  /** Undoes the most recent issue, return or renewal in this tab (Command history). Librarian only. */
  async undoLast({ actor }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const result = commandHistory.undoLast();
    if (result === null) throw new ServiceError(ErrorCodes.NOT_FOUND, 'Nothing to undo in this session.');
    if (result === false) {
      throw new ServiceError(
        ErrorCodes.NOT_ALLOWED,
        'The last action can no longer be undone, because the copy was handed on or the fine was paid.'
      );
    }
    eventBus.emit('loan:changed', {});
    eventBus.emit('reservation:changed', {});
    return result.label;
  },

  /**
   * Looks up a copy by barcode for the desk: its title, its status, and the open loan or hold on it.
   * @returns {Promise<{copy:object, title:string, loan:object|null, holdFor:string|null}>}
   */
  async findCopy({ actor, barcode }) {
    await simulateLatency();
    requireRole(actor, ['librarian']);
    const code = String(barcode ?? '').trim();
    const copy = copyRepository.listAll().find((c) => c.barcode === code);
    if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'No copy has that barcode.');
    const users = userRepository.listAll();
    const loan = activeLoanForCopy(copy.id);
    const hold = reservationRepository.listAll().find((r) => r.copyId === copy.id && r.state === 'held');
    return {
      copy,
      title: titleOf(copy.titleId)?.title ?? '',
      loan: loan
        ? { ...loan, memberName: users.find((u) => u.id === loan.memberId)?.fullName ?? loan.memberId }
        : null,
      holdFor: hold ? users.find((u) => u.id === hold.memberId)?.fullName ?? hold.memberId : null,
    };
  },

  /** @returns {string|null} The label of the action that undo would reverse. */
  peekUndo() {
    return commandHistory.peek();
  },

  /**
   * Loans with member, title, barcode and overdue status. Librarian sees all, a member sees their own.
   * @returns {Promise<Array>}
   */
  async listLoans(actor, { memberId = null, activeOnly = false } = {}) {
    await simulateLatency();
    requireRole(actor, ['librarian', 'member']);
    const scopedMember = actor.role === 'member' ? actor.userId : memberId;
    const now = clockService.now();
    const users = userRepository.listAll();
    const titles = titleRepository.listAll();
    const copies = copyRepository.listAll();
    return loanRepository
      .listAll()
      .filter((l) => (scopedMember ? l.memberId === scopedMember : true))
      .filter((l) => (activeOnly ? l.state === 'active' : true))
      .map((l) => {
        const overdue = l.state === 'active' && new Date(l.dueAt).getTime() < now.getTime();
        return {
          ...l,
          memberName: users.find((u) => u.id === l.memberId)?.fullName ?? l.memberId,
          titleName: titles.find((t) => t.id === l.titleId)?.title ?? l.titleId,
          barcode: copies.find((c) => c.id === l.copyId)?.barcode ?? '',
          overdue,
          daysOverdue: overdue ? daysBetween(new Date(l.dueAt), now) : 0,
          renewalsLeft: Math.max(0, (memberTypeOf(users.find((u) => u.id === l.memberId))?.renewalLimit ?? 0) - l.renewals),
        };
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  },
};
