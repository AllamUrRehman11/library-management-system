// Category repository: data access for book categories (managed by the admin later).
import categoriesSeed from '@/data/seed/categories.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class CategoryRepository extends BaseRepository {
  constructor() {
    super({ name: 'categories', seed: categoriesSeed });
  }
}

export const categoryRepository = new CategoryRepository();
