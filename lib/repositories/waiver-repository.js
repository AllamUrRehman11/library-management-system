// Waiver repository: one record per fine waiver request.
import waiverRepositorySeed from '@/data/seed/waivers.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class WaiverRepository extends BaseRepository {
  constructor() {
    super({ name: 'waivers', seed: waiverRepositorySeed });
  }
}

export const waiverRepository = new WaiverRepository();
