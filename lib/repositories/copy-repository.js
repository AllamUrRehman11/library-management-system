// Copy repository: data access for physical copies (one record per barcode on the shelf).
import copiesSeed from '@/data/seed/copies.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class CopyRepository extends BaseRepository {
  constructor() {
    super({ name: 'copies', seed: copiesSeed });
  }
}

export const copyRepository = new CopyRepository();
