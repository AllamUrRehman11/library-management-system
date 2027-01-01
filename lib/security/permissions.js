// Service-level permission check. The RoleGuard protects pages in the browser.
// Services check the role again, so a page that skips the guard still cannot do a forbidden action.
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

/**
 * @param {{role:string}|null} actor The logged-in user's session (or null).
 * @param {string[]} roles Roles allowed to do the action.
 * @throws {ServiceError} NOT_ALLOWED when the actor is missing or not in the list.
 */
export function requireRole(actor, roles) {
  if (!actor || !roles.includes(actor.role)) {
    throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'Your account cannot do this.');
  }
  return actor;
}

/** Copies a record so a later change cannot alter a saved snapshot. */
export function snapshot(record) {
  return record === null || record === undefined ? record : JSON.parse(JSON.stringify(record));
}
