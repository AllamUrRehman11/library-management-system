// Rating repository: one record per member and title.
import ratingRepositorySeed from '@/data/seed/ratings.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class RatingRepository extends BaseRepository {
  constructor() {
    super({ name: 'ratings', seed: ratingRepositorySeed });
  }
}

export const ratingRepository = new RatingRepository();
