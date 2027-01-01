// Rules repository: data access for library rules and member types (rules.json).
// The admin edits these. Every rule the services use is read from here, never hard-coded.
import rulesSeed from '@/data/seed/rules.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class RulesRepository extends BaseRepository {
  constructor() {
    super({ name: 'rules', seed: rulesSeed });
  }

  /** The whole rules object: currency, memberTypes and library settings. */
  get() {
    return this._load();
  }

  /** Replaces the whole rules object. */
  set(rules) {
    this._saveAll(rules);
    return rules;
  }
}

export const rulesRepository = new RulesRepository();
