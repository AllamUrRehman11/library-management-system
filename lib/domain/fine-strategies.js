// Strategy pattern for fines. Each member type gets a fine strategy built from its own rate.
// The loan and return code calls calculate() and never knows which member type it is.
// A new fine rule is a new class (or new settings), and the loan service does not change (quality requirement).

export class PerDayFineStrategy {
  /**
   * @param {object} settings
   * @param {number} settings.ratePerDay  Fine per chargeable day (PKR), from the member type.
   * @param {number} settings.graceDays   Days after the due date that are not charged.
   * @param {number} settings.cap         Largest fine allowed (PKR), from library rules.
   */
  constructor({ ratePerDay, graceDays, cap }) {
    this.ratePerDay = ratePerDay;
    this.graceDays = graceDays;
    this.cap = cap;
  }

  /**
   * @param {number} daysLate Whole days between the due date and the return date (0 when on time).
   * @returns {{daysLate:number, chargeableDays:number, rate:number, graceDays:number, cap:number, amount:number, capped:boolean}}
   */
  calculate(daysLate) {
    const late = Math.max(0, Math.floor(daysLate));
    const chargeableDays = Math.max(0, late - this.graceDays);
    const raw = chargeableDays * this.ratePerDay;
    const amount = Math.min(raw, this.cap);
    return {
      daysLate: late,
      chargeableDays,
      rate: this.ratePerDay,
      graceDays: this.graceDays,
      cap: this.cap,
      amount,
      capped: raw > this.cap,
    };
  }
}

/**
 * Picks the fine strategy for a member type.
 * @param {object} memberType An entry of rules.memberTypes (has finePerDay).
 * @param {object} library    rules.library (graceDays, maxFineCap).
 */
export function fineStrategyFor(memberType, library) {
  return new PerDayFineStrategy({
    ratePerDay: memberType.finePerDay,
    graceDays: library.graceDays,
    cap: library.maxFineCap,
  });
}
