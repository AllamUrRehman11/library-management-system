// E-book repository: digital resources with reader slots and expiry.
import ebookRepositorySeed from '@/data/seed/ebooks.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class EbookRepository extends BaseRepository {
  constructor() {
    super({ name: 'ebooks', seed: ebookRepositorySeed });
  }
}

export const ebookRepository = new EbookRepository();
