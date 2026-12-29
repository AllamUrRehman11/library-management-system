// Auth service: login, logout and the current session.
// The session holds who is logged in. It never holds the password.

import { userRepository } from '@/lib/repositories/user-repository';
import { storage } from '@/lib/storage/storage';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const SESSION_KEY = 'session';

// Where each role lands after login. Also used by RoleGuard to send users back to their own portal.
export const ROLE_HOME = {
  admin: '/portal/admin',
  librarian: '/portal/librarian',
  member: '/portal/member',
  acquisitions: '/portal/acquisitions',
};

export const authService = {
  /**
   * Logs a user in and stores the session.
   * @param {string} username
   * @param {string} password
   * @returns {Promise<object>} The session: { userId, username, fullName, role, loggedInAt }.
   * @throws {ServiceError} INVALID_INPUT, NOT_ALLOWED or STORAGE_FAILED.
   */
  async login(username, password) {
    if (!username || !username.trim() || !password) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter both username and password.');
    }

    const user = await userRepository.findByUsername(username);

    // Same message for "no such user" and "wrong password", so the form does not reveal which usernames exist.
    if (!user || user.password !== password) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Wrong username or password.');
    }

    if (!user.active) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This account is deactivated. Contact the library admin.');
    }

    const session = {
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      loggedInAt: new Date().toISOString(),
    };

    const saved = storage.write(SESSION_KEY, session);
    if (!saved) {
      throw new ServiceError(ErrorCodes.STORAGE_FAILED, 'Could not start your session. Check browser storage settings.');
    }

    return session;
  },

  /** Ends the current session. */
  logout() {
    storage.remove(SESSION_KEY);
  },

  /**
   * Returns the logged-in user's session, or null when nobody is logged in.
   * Synchronous on purpose: guards need the answer immediately.
   */
  getSession() {
    return storage.read(SESSION_KEY, null);
  },
};
