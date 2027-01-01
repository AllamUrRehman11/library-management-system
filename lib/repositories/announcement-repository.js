// Announcement repository: notices shown on every member dashboard.
import announcementRepositorySeed from '@/data/seed/announcements.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class AnnouncementRepository extends BaseRepository {
  constructor() {
    super({ name: 'announcements', seed: announcementRepositorySeed });
  }
}

export const announcementRepository = new AnnouncementRepository();
