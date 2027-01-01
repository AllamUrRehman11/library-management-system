// Reservation repository: data access for the hold queue (one record per reservation).
import reservationsSeed from '@/data/seed/reservations.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class ReservationRepository extends BaseRepository {
  constructor() {
    super({ name: 'reservations', seed: reservationsSeed });
  }

  /** Every reservation, without latency. Services add the delay once per call. */
  listAll() {
    return this._load();
  }

  /** Inserts a reservation, or replaces the one with the same id. */
  save(reservation) {
    const all = this._load();
    const index = all.findIndex((item) => item.id === reservation.id);
    if (index === -1) all.push(reservation);
    else all[index] = reservation;
    this._saveAll(all);
    return reservation;
  }
}

export const reservationRepository = new ReservationRepository();
