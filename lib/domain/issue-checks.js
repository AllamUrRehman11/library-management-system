// Chain of Responsibility for the checks made before a book is issued.
// Each check either stops the chain with a clear reason, or passes the request to the next check.
// To add or reorder a check, change the list in buildIssueChain(). No other code changes.
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

class CheckHandler {
  /** Short name shown on the desk checklist. */
  static label = 'Check';

  setNext(handler) {
    this.next = handler;
    return handler;
  }

  /** Runs this check, then the next one. Throws ServiceError to stop. */
  handle(context) {
    const problem = this.check(context);
    if (problem) throw new ServiceError(ErrorCodes.NOT_ALLOWED, problem);
    return this.next ? this.next.handle(context) : context;
  }

  /** @returns {string|null} A reason to refuse, or null to pass. */
  check() {
    return null;
  }
}

/** The member account must exist, be active, and be a member. */
class MemberActiveCheck extends CheckHandler {
  static label = 'Member account is active';
  check({ member }) {
    if (!member) return 'That member could not be found.';
    if (member.role !== 'member') return 'Only member accounts can borrow books.';
    if (!member.active) return 'This member account is deactivated.';
    return null;
  }
}

/** The member may not have more active loans than their member type allows. */
class LoanLimitCheck extends CheckHandler {
  static label = 'Within borrow limit';
  check({ memberType, activeLoanCount }) {
    if (activeLoanCount >= memberType.borrowLimit) {
      return `This member already has ${activeLoanCount} books. The limit for ${memberType.label} is ${memberType.borrowLimit}.`;
    }
    return null;
  }
}

/** Unpaid fines above the threshold block a new issue. */
class UnpaidFineCheck extends CheckHandler {
  static label = 'Unpaid fines under threshold';
  check({ unpaidTotal, threshold }) {
    if (unpaidTotal > threshold) {
      return `This member owes PKR ${unpaidTotal}. Fines above PKR ${threshold} must be paid first.`;
    }
    return null;
  }
}

/** The copy must be on the shelf, or held for this member. */
class CopyAvailableCheck extends CheckHandler {
  static label = 'Copy is on the shelf';
  check({ copy }) {
    if (copy.status === 'available' || copy.status === 'held') return null;
    return `This copy is ${copy.status.replace('_', ' ')} and cannot be issued.`;
  }
}

/** A copy held for someone else is theirs. A queue for the title comes before a free copy. */
class ReservationPriorityCheck extends CheckHandler {
  static label = 'Reservation priority';
  check({ copy, member, heldForMemberId, queueAheadOfMember }) {
    if (copy.status === 'held' && heldForMemberId !== member.id) {
      return 'This copy is held for another member who has reserved it.';
    }
    if (copy.status === 'available' && queueAheadOfMember) {
      return 'Other members are waiting for this title. Serve the first member in the queue.';
    }
    return null;
  }
}

/** Builds the chain in the order the brief lists the checks. Returns the first handler. */
export function buildIssueChain() {
  const first = new MemberActiveCheck();
  first
    .setNext(new LoanLimitCheck())
    .setNext(new UnpaidFineCheck())
    .setNext(new CopyAvailableCheck())
    .setNext(new ReservationPriorityCheck());
  return first;
}

/**
 * Runs every check without stopping at the first refusal, so the desk can show a full checklist.
 * The same rules as buildIssueChain(), read-only.
 * @returns {Array<{label: string, ok: boolean, reason: string|null}>}
 */
export function evaluateIssueChecks(context) {
  const checks = [new MemberActiveCheck(), new LoanLimitCheck(), new UnpaidFineCheck(), new CopyAvailableCheck(), new ReservationPriorityCheck()];
  return checks.map((check) => {
    const reason = check.check(context);
    return { label: check.constructor.label, ok: !reason, reason };
  });
}
