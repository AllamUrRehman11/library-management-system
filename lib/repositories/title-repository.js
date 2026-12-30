// Title repository: data access for catalogue titles (one record per book, not per physical copy).
import titlesSeed from '@/data/seed/titles.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class TitleRepository extends BaseRepository {
  constructor() {
    super({ name: 'titles', seed: titlesSeed });
  }
}

// One shared instance for the whole app.
export const titleRepository = new TitleRepository();
