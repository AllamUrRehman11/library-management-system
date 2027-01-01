// Copy repository: data access for physical copies (one record per barcode on the shelf).
import copiesSeed from '@/data/seed/copies.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class CopyRepository extends BaseRepository {
  constructor() {
    super({ name: 'copies', seed: copiesSeed });
  }

  /** Every copy, without latency. Services add the delay once per call. */
  listAll() {
    return this._load();
  }

  /**
   * Changes the status of one copy and saves it.
   * @returns {object|null} The updated copy, or null when the id is unknown.
   */
  setStatus(copyId, status) {
    const all = this._load();
    const copy = all.find((item) => item.id === copyId);
    if (!copy) return null;
    copy.status = status;
    this._saveAll(all);
    return copy;
  }
}

export const copyRepository = new CopyRepository();
