// Base repository (Repository pattern).
// It is the only code that knows how records are stored: a JSON seed on first launch,
// then the storage adapter for every later change. Services use repositories and never touch storage.
// The storage adapter is passed in (Dependency Inversion, SOLID D): tests can pass a fake store.

import { storage } from '@/lib/storage/storage';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

export class BaseRepository {
  /**
   * @param {object} options
   * @param {string} options.name Storage key, e.g. "users". Must be unique per collection.
   * @param {Array}  options.seed Records imported from data/seed/*.json.
   * @param {object} [options.store] Storage adapter with read, write and remove. Defaults to the browser adapter.
   */
  constructor({ name, seed, store = storage }) {
    this.name = name;
    this.seed = seed;
    this.store = store;
  }

  /**
   * Reads all records from storage. On first launch (nothing stored yet),
   * copies the seed data into storage and returns that copy.
   * Returns a fresh copy each time, so callers cannot change stored data by accident.
   */
  _load() {
    const stored = this.store.read(this.name, null);
    if (stored !== null) return stored;

    const copy = JSON.parse(JSON.stringify(this.seed));
    this.store.write(this.name, copy);
    return copy;
  }

  /**
   * Replaces every record in this collection.
   * Throws STORAGE_FAILED if the browser refuses to save.
   */
  _saveAll(records) {
    const saved = this.store.write(this.name, records);
    if (!saved) {
      throw new ServiceError(
        ErrorCodes.STORAGE_FAILED,
        'Could not save your changes. Free up browser storage and try again.'
      );
    }
  }

  /** Every record, without latency. Services add the delay once per call. */
  listAll() {
    return this._load();
  }

  /** Inserts a record, or replaces the one with the same id. Returns the record. */
  save(record) {
    const all = this._load();
    const index = all.findIndex((item) => item.id === record.id);
    if (index === -1) all.push(record);
    else all[index] = record;
    this._saveAll(all);
    return record;
  }

  /** Removes the record with this id. Returns true when something was removed. */
  remove(id) {
    const all = this._load();
    const next = all.filter((item) => item.id !== id);
    if (next.length === all.length) return false;
    this._saveAll(next);
    return true;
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
