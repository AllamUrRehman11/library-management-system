// Thin wrapper over window.localStorage.
// Only this file talks to the browser storage API, so swapping it for IndexedDB later changes one file.
//
// Note: localStorage exists only in the browser. On the server (during Next.js rendering)
// every call returns the fallback value, and nothing is written.

const PREFIX = 'lms:'; // keeps our keys separate from anything else on the same domain

function hasLocalStorage() {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export const storage = {
  /**
   * Reads and parses a stored value.
   * @param {string} key      Name of the value (without the prefix).
   * @param {*}      fallback Returned when the key is missing or unreadable.
   */
  read(key, fallback = null) {
    if (!hasLocalStorage()) return fallback;
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      // Corrupted JSON or blocked storage: log it and fall back instead of crashing the page.
      console.error(`[storage] could not read "${key}"`, error);
      return fallback;
    }
  },

  /**
   * Saves a value as JSON.
   * @returns {boolean} true when saved, false when the browser refused (e.g. quota full).
   */
  write(key, value) {
    if (!hasLocalStorage()) return false;
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`[storage] could not write "${key}"`, error);
      return false;
    }
  },

  /** Removes a stored value. */
  remove(key) {
    if (!hasLocalStorage()) return;
    window.localStorage.removeItem(PREFIX + key);
  },
};
