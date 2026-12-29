// Shared error type for every service and repository.
// The UI shows error.message to the user, and error.code tells the code what kind of failure it was.

export const ErrorCodes = {
  INVALID_INPUT: 'INVALID_INPUT', // bad or missing input from the user
  NOT_ALLOWED: 'NOT_ALLOWED', // the rule or role does not permit this action
  NOT_FOUND: 'NOT_FOUND', // the record does not exist
  CONFLICT: 'CONFLICT', // the action clashes with current data (e.g. copy already on loan)
  STORAGE_FAILED: 'STORAGE_FAILED', // the browser refused to save data
};

export class ServiceError extends Error {
  /**
   * @param {string} code    One of ErrorCodes.
   * @param {string} message Friendly message that can be shown to the user.
   */
  constructor(code, message) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
  }
}
