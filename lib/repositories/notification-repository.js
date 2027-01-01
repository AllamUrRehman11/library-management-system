// Notification repository: data access for in-app notices (one record per notice).
import notificationsSeed from '@/data/seed/notifications.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class NotificationRepository extends BaseRepository {
  constructor() {
    super({ name: 'notifications', seed: notificationsSeed });
  }

  /** Every notice, without latency. */
  listAll() {
    return this._load();
  }

  /** Adds one notice to the end of the list. */
  add(notice) {
    const all = this._load();
    all.push(notice);
    this._saveAll(all);
    return notice;
  }

  /** Replaces the whole list. Used when many notices change at once (for example, mark all as read). */
  replaceAll(records) {
    this._saveAll(records);
  }
}

export const notificationRepository = new NotificationRepository();
