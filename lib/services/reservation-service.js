// Reservation service: the hold queue for titles with no copy on the shelf.
// Rules: a member joins a queue when no copy is free. A returned copy is held for the first member in line
// for N days (rules.json, reservationHoldDays). When the hold expires, the copy passes to the next member.
//
// States: queued -> held -> collected, or held -> expired, or any open state -> cancelled.
// Any other change is refused (State pattern: one table says which moves are allowed).

import { reservationRepository as defaultReservationRepository } from '@/lib/repositories/reservation-repository';
import { copyRepository as defaultCopyRepository } from '@/lib/repositories/copy-repository';
import { titleRepository as defaultTitleRepository } from '@/lib/repositories/title-repository';
import { userRepository as defaultUserRepository } from '@/lib/repositories/user-repository';
import { clockService as defaultClockService } from '@/lib/services/clock-service';
import { notificationService as defaultNotificationService } from '@/lib/services/notification-service';
import { eventBus as defaultEventBus } from '@/lib/events/event-bus';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';
import { newId } from '@/lib/utils/ids';
import { formatDate } from '@/lib/utils/format';
import rules from '@/data/seed/rules.json';

const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_STATES = ['queued', 'held'];
const STATE_ORDER = { held: 0, queued: 1, expired: 2 };

// The allowed moves between states. Anything not listed is refused.
const TRANSITIONS = {
  queued: ['held', 'cancelled'],
  held: ['collected', 'expired', 'cancelled'],
  expired: ['cancelled'],
  collected: [],
  cancelled: [],
};

/**
 * Builds the reservation service from its dependencies (Dependency Inversion, SOLID D).
 * The app uses the default dependencies below. Tests can pass fakes instead.
 * @param {object} [deps] Any of: reservationRepository, copyRepository, titleRepository, userRepository,
 *   clockService, notificationService, eventBus.
 */
export function createReservationService(deps = {}) {
  const reservationRepository = deps.reservationRepository ?? defaultReservationRepository;
  const copyRepository = deps.copyRepository ?? defaultCopyRepository;
  const titleRepository = deps.titleRepository ?? defaultTitleRepository;
  const userRepository = deps.userRepository ?? defaultUserRepository;
  const clockService = deps.clockService ?? defaultClockService;
  const notificationService = deps.notificationService ?? defaultNotificationService;
  const eventBus = deps.eventBus ?? defaultEventBus;

  /** Changes a reservation's state, but only along an allowed move, then saves it. */
  function moveTo(reservation, nextState, extra = {}) {
    const allowed = TRANSITIONS[reservation.state] ?? [];
    if (!allowed.includes(nextState)) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, `A ${reservation.state} reservation cannot become ${nextState}.`);
    }
    Object.assign(reservation, { state: nextState }, extra);
    reservationRepository.save(reservation);
    return reservation;
  }

  /** Queued reservations for one title, oldest first. The first one is at the front of the line. */
  function queueFor(titleId) {
    return reservationRepository
      .listAll()
      .filter((r) => r.titleId === titleId && r.state === 'queued')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  function titleName(titleId) {
    return titleRepository.listAll().find((t) => t.id === titleId)?.title ?? titleId;
  }

  function findOrThrow(reservationId) {
    const reservation = reservationRepository.listAll().find((r) => r.id === reservationId);
    if (!reservation) {
      throw new ServiceError(ErrorCodes.NOT_FOUND, 'That reservation could not be found.');
    }
    return reservation;
  }

  /** Adds the title name, member name and queue position, so the screens do not have to look them up. */
  function enrich(reservation) {
    const position =
      reservation.state === 'queued'
        ? queueFor(reservation.titleId).findIndex((r) => r.id === reservation.id) + 1
        : null;
    const member = userRepository.listAll().find((u) => u.id === reservation.memberId);
    return {
      ...reservation,
      titleName: titleName(reservation.titleId),
      memberName: member?.fullName ?? reservation.memberId,
      position,
    };
  }

  /**
   * Gives a free copy of a title to the first member in the queue, and starts their hold.
   * Does nothing when nobody is waiting or no copy is free.
   */
  function offerToNext(titleId) {
    const [next] = queueFor(titleId);
    if (!next) return;

    const freeCopy = copyRepository.listAll().find((c) => c.titleId === titleId && c.status === 'available');
    if (!freeCopy) return;

    const holdUntil = new Date(clockService.now().getTime() + rules.library.reservationHoldDays * DAY_MS).toISOString();
    copyRepository.setStatus(freeCopy.id, 'held');
    moveTo(next, 'held', { copyId: freeCopy.id, holdUntil });

    notificationService.create({
      userId: next.memberId,
      type: 'reservation_ready',
      message: `"${titleName(titleId)}" is held for you until ${formatDate(holdUntil)}. Collect it from the desk.`,
    });
  }

  /**
   * Finds holds whose pickup date has passed, expires them, and passes the copy to the next member.
   * Safe to run again and again: an expired hold is no longer "held", so it is never handled twice.
   * @returns {number} How many holds expired.
   */
  function expireDueHolds() {
    const now = clockService.now().getTime();
    const due = reservationRepository
      .listAll()
      .filter((r) => r.state === 'held' && new Date(r.holdUntil).getTime() < now);

    due.forEach((reservation) => {
      moveTo(reservation, 'expired');
      copyRepository.setStatus(reservation.copyId, 'available');
      notificationService.create({
        userId: reservation.memberId,
        type: 'reservation_expired',
        message: `Your hold on "${titleName(reservation.titleId)}" has expired. It has passed to the next member.`,
      });
      offerToNext(reservation.titleId);
    });

    if (due.length > 0) eventBus.emit('reservation:changed', { reason: 'expired' });
    return due.length;
  }

  const reservationService = {
    /**
     * A member joins the queue for a title that has no free copy.
     * @throws {ServiceError} NOT_FOUND, NOT_ALLOWED (no copies), CONFLICT (copy free or already reserved).
     */
    async reserve({ memberId, titleId }) {
      await simulateLatency();
      if (!memberId) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Log in to reserve a book.');
      if (!titleRepository.listAll().some((t) => t.id === titleId)) {
        throw new ServiceError(ErrorCodes.NOT_FOUND, 'That title could not be found.');
      }

      const copies = copyRepository.listAll().filter((c) => c.titleId === titleId);
      if (copies.length === 0) {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This title has no copies in the library yet.');
      }
      if (copies.some((c) => c.status === 'available')) {
        throw new ServiceError(ErrorCodes.CONFLICT, 'A copy is on the shelf now. Borrow it at the desk instead.');
      }

      const duplicate = reservationRepository
        .listAll()
        .find((r) => r.memberId === memberId && r.titleId === titleId && OPEN_STATES.includes(r.state));
      if (duplicate) {
        throw new ServiceError(ErrorCodes.CONFLICT, 'You already have an active reservation for this title.');
      }

      const reservation = {
        id: newId('R'),
        memberId,
        titleId,
        state: 'queued',
        createdAt: clockService.now().toISOString(),
        copyId: null,
        holdUntil: null,
      };
      reservationRepository.save(reservation);
      eventBus.emit('reservation:changed', { titleId });
      return enrich(reservation);
    },

    /**
     * Cancels a reservation. Members cancel their own. The librarian can cancel any, including an expired hold.
     * Cancelling a held copy puts it back on the shelf and offers it to the next member.
     */
    async cancel({ reservationId, actorId, actorRole }) {
      await simulateLatency();
      const reservation = findOrThrow(reservationId);
      const isLibrarian = actorRole === 'librarian';

      if (!isLibrarian && reservation.memberId !== actorId) {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'You can only cancel your own reservations.');
      }
      if (!isLibrarian && reservation.state === 'expired') {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only the librarian can clear an expired hold.');
      }

      const wasHeld = reservation.state === 'held';
      const { copyId, titleId } = reservation;
      moveTo(reservation, 'cancelled', wasHeld ? { holdUntil: null } : {});

      if (wasHeld && copyId) {
        copyRepository.setStatus(copyId, 'available');
        offerToNext(titleId);
      }
      eventBus.emit('reservation:changed', { titleId });
      return enrich(reservation);
    },

    /** The librarian hands a held copy to the member. The copy is now on loan. */
    async markCollected({ reservationId, actorRole }) {
      await simulateLatency();
      if (actorRole !== 'librarian') {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only the librarian can mark a hold as collected.');
      }
      const reservation = findOrThrow(reservationId);
      moveTo(reservation, 'collected');
      copyRepository.setStatus(reservation.copyId, 'on_loan');
      eventBus.emit('reservation:changed', { titleId: reservation.titleId });
      return enrich(reservation);
    },

    /**
     * The librarian checks in a returned copy. This is the same step the return flow (Day 4) will use.
     * If a member is waiting, the copy is held for them straight away.
     */
    async releaseCopy({ copyId, actorRole }) {
      await simulateLatency();
      if (actorRole !== 'librarian') {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only the librarian can check in a return.');
      }
      const copy = copyRepository.listAll().find((c) => c.id === copyId);
      if (!copy) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That copy could not be found.');
      if (copy.status !== 'on_loan') {
        throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Only a copy that is on loan can be checked in.');
      }

      copyRepository.setStatus(copyId, 'available');
      offerToNext(copy.titleId);
      eventBus.emit('reservation:changed', { titleId: copy.titleId });
      return copyRepository.listAll().find((c) => c.id === copyId);
    },

    /** @returns {Promise<Array>} One member's reservations, newest first. */
    async listForMember(memberId) {
      await simulateLatency();
      expireDueHolds();
      return reservationRepository
        .listAll()
        .filter((r) => r.memberId === memberId)
        .map(enrich)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    /** @returns {Promise<Array>} Every open hold, queue entry and expired hold, grouped by title. */
    async listActive() {
      await simulateLatency();
      expireDueHolds();
      return reservationRepository
        .listAll()
        .filter((r) => OPEN_STATES.includes(r.state) || r.state === 'expired')
        .map(enrich)
        .sort(
          (a, b) =>
            a.titleName.localeCompare(b.titleName) ||
            STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
            a.createdAt.localeCompare(b.createdAt)
        );
    },

    /**
     * Called after a copy comes back to the shelf (the return flow). Holds it for the next member in line, if any.
     * Synchronous, because the circulation flow calls it right after a command.
     */
    offerNextFor(titleId) {
      offerToNext(titleId);
      eventBus.emit('reservation:changed', { titleId });
    },

    /** @returns {Promise<number>} How many holds and queue entries are open right now. */
    async countOpen() {
      await simulateLatency();
      expireDueHolds();
      return reservationRepository.listAll().filter((r) => OPEN_STATES.includes(r.state)).length;
    },
  };

  // Holds expire as the demo clock moves. Every open tab reacts, and the check is safe to repeat.
  eventBus.subscribe('clock:changed', () => expireDueHolds());

  return reservationService;
}

// The app-wide instance, built from the default dependencies.
export const reservationService = createReservationService();
