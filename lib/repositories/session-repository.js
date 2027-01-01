// Session repository: data access for the one logged-in session.
// Services use this instead of touching storage directly, so the storage adapter stays behind repositories.
import { storage as defaultStore } from '@/lib/storage/storage';

const SESSION_KEY = 'session';

class SessionRepository {
  constructor(store = defaultStore) {
    this.store = store;
  }

  /** @returns {object|null} The stored session, or null when nobody is logged in. */
  get() {
    return this.store.read(SESSION_KEY, null);
  }

  /** @returns {boolean} true when saved, false when the browser refused. */
  save(session) {
    return this.store.write(SESSION_KEY, session);
  }

  /** Removes the session (log out). */
  clear() {
    this.store.remove(SESSION_KEY);
  }
}

export const sessionRepository = new SessionRepository();
