// User repository: data access for login accounts (admin, librarian, member, acquisitions).
import usersSeed from '@/data/seed/users.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class UserRepository extends BaseRepository {
  constructor() {
    super({ name: 'users', seed: usersSeed });
  }

  /** Every account, without latency. */
  listAll() {
    return this._load();
  }

  /**
   * Finds an account by username (case-insensitive).
   * @param {string} username
   * @returns {Promise<object|null>} The account, or null when no account matches.
   */
  async findByUsername(username) {
    const users = await this.getAll();
    const wanted = username.trim().toLowerCase();
    return users.find((user) => user.username.toLowerCase() === wanted) ?? null;
  }
}

// One shared instance for the whole app.
export const userRepository = new UserRepository();
