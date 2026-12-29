// Simulates a server round trip so the UI shows real loading states.
// Every service call goes through this delay, as the brief requires.

export const SERVICE_DELAY_MS = 300;

/**
 * Waits for a short time before resolving.
 * @param {number} ms Milliseconds to wait.
 * @returns {Promise<void>}
 */
export function simulateLatency(ms = SERVICE_DELAY_MS) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
