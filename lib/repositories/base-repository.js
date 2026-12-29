// Base repository (Repository pattern).
// It is the only code that knows how records are stored: a JSON seed on first launch,
// then browser storage for every later change. Services use repositories and never touch storage.

import { storage } from '@/lib/storage/storage';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

export class BaseRepository {
  /**
   * @param {object} options
   * @param {string} options.name Storage key, e.g. "users". Must be unique per collection.
   * @param {Array}  options.seed Records imported from data/seed/*.json.
   */
  constructor({ name, seed }) {
    this.name = name;
    this.seed = seed;
  }

  /**
   * Reads all records from storage. On first launch (nothing stored yet),
   * copies the seed data into storage and returns that copy.
   * Returns a fresh copy each time, so callers cannot change stored data by accident.
   */
  _load() {
    const stored = storage.read(this.name, null);
    if (stored !== null) return stored;

    const copy = JSON.parse(JSON.stringify(this.seed));
    storage.write(this.name, copy);
    return copy;
  }

  /**
   * Replaces every record in this collection.
   * Throws STORAGE_FAILED if the browser refuses to save.
   */
  _saveAll(records) {
    const saved = storage.write(this.name, records);
    if (!saved) {
      throw new ServiceError(
        ErrorCodes.STORAGE_FAILED,
        'Could not save your changes. Free up browser storage and try again.'
      );
    }
  }

  /** @returns {Promise<Array>} Every record in the collection. */
  async getAll() {
    await simulateLatency();
    return this._load();
  }

  /**
   * @param {string} id Record id, e.g. "U001".
   * @returns {Promise<object>} The matching record.
   * @throws {ServiceError} NOT_FOUND when no record has that id.
   */
  async getById(id) {
    await simulateLatency();
    const record = this._load().find((item) => item.id === id);
    if (!record) {
      throw new ServiceError(ErrorCodes.NOT_FOUND, `No ${this.name} record found for id ${id}.`);
    }
    return record;
  }
}
