// Clock service: the demo clock. Every time-based rule reads the date from here, never from new Date().
// That is how a marker can test a week of loans in one minute.

import { clockRepository } from '@/lib/repositories/clock-repository';
import { eventBus } from '@/lib/events/event-bus';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ADVANCE_DAYS = 60;

/** Current state of the clock, in a form the UI can show. */
function snapshot() {
  const { offsetDays } = clockRepository.read();
  return {
    offsetDays,
    date: new Date(Date.now() + offsetDays * DAY_MS).toISOString(),
  };
}

// Singleton (Design Patterns slide 1): exactly one demo clock. Two clocks would show two dates.
export const clockService = {
  /**
   * Synchronous, for other services that need the demo date right away.
   * @returns {Date} The demo date and time.
   */
  now() {
    return new Date(Date.now() + clockRepository.read().offsetDays * DAY_MS);
  },

  /** @returns {Promise<{offsetDays:number, date:string}>} */
  async getState() {
    await simulateLatency();
    return snapshot();
  },

  /**
   * Moves the demo clock forward and tells every open tab.
   * @param {number} days Whole number from 1 to 60.
   * @throws {ServiceError} INVALID_INPUT for a bad number, STORAGE_FAILED when saving fails.
   */
  async advanceDays(days) {
    await simulateLatency();
    const count = Number(days);
    if (!Number.isInteger(count) || count < 1 || count > MAX_ADVANCE_DAYS) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, `Enter a whole number of days from 1 to ${MAX_ADVANCE_DAYS}.`);
    }

    const current = clockRepository.read();
    const saved = clockRepository.write({ offsetDays: current.offsetDays + count });
    if (!saved) {
      throw new ServiceError(ErrorCodes.STORAGE_FAILED, 'Could not save the demo clock. Free up browser storage.');
    }

    const state = snapshot();
    eventBus.emit('clock:changed', state);
    return state;
  },

  /** Puts the demo clock back to the real date. */
  async reset() {
    await simulateLatency();
    const saved = clockRepository.write({ offsetDays: 0 });
    if (!saved) {
      throw new ServiceError(ErrorCodes.STORAGE_FAILED, 'Could not save the demo clock. Free up browser storage.');
    }
    const state = snapshot();
    eventBus.emit('clock:changed', state);
    return state;
  },
};
