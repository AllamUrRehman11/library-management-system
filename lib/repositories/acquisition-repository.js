// Acquisition repository: one record per purchase suggestion from a member.
import acquisitionRepositorySeed from '@/data/seed/acquisitions.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class AcquisitionRepository extends BaseRepository {
  constructor() {
    super({ name: 'acquisitions', seed: acquisitionRepositorySeed });
  }
}

export const acquisitionRepository = new AcquisitionRepository();
