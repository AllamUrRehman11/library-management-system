// State pattern (one table per lifecycle). A transition table says which moves are allowed.
// Loans, copies, acquisitions, purchase orders and waivers all use this, so no service has long if-chains.
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

/**
 * @param {string} name   Lifecycle name, used in error messages, e.g. "loan".
 * @param {object} table  Map of state -> array of states it may move to.
 */
export function createStateMachine(name, table) {
  return {
    /** @returns {string[]} Moves allowed from this state. */
    allowedFrom(state) {
      return table[state] ?? [];
    },
    /** @returns {boolean} True when the move is allowed. */
    canMove(from, to) {
      return (table[from] ?? []).includes(to);
    },
    /** Throws NOT_ALLOWED when the move is not in the table. */
    assertMove(from, to) {
      if (!this.canMove(from, to)) {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, `A ${name} that is ${from} cannot become ${to}.`);
      }
      return to;
    },
  };
}

export const loanStates = createStateMachine('loan', {
  active: ['returned', 'lost'],
  returned: [],
  lost: [],
});

export const copyStates = createStateMachine('copy', {
  available: ['on_loan', 'held', 'damaged', 'lost', 'withdrawn'],
  held: ['on_loan', 'available', 'damaged'],
  on_loan: ['available', 'damaged', 'lost'],
  damaged: ['available', 'withdrawn', 'lost'],
  lost: ['withdrawn'],
  withdrawn: [],
});

export const acquisitionStates = createStateMachine('suggestion', {
  suggested: ['accepted', 'rejected', 'merged'],
  accepted: ['ordered', 'rejected'],
  ordered: ['received'],
  received: [],
  rejected: [],
  merged: [],
});

export const purchaseOrderStates = createStateMachine('purchase order', {
  pending_approval: ['approved', 'rejected'],
  approved: ['ordered'],
  ordered: ['received'],
  received: [],
  rejected: [],
});

export const waiverStates = createStateMachine('waiver request', {
  pending: ['approved', 'rejected'],
  approved: [],
  rejected: [],
});
