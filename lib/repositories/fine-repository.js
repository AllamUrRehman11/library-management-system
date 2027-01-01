// Fine repository: one record per fine, with its breakdown and waiver status.
import fineRepositorySeed from '@/data/seed/fines.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class FineRepository extends BaseRepository {
  constructor() {
    super({ name: 'fines', seed: fineRepositorySeed });
  }
}

export const fineRepository = new FineRepository();
