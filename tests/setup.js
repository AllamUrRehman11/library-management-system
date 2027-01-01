// Gives the storage adapter a browser-like localStorage, and removes the fake latency from service calls.
import { vi, beforeEach } from 'vitest';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
}

globalThis.window = { localStorage: new MemoryStorage() };

vi.mock('@/lib/utils/simulate', () => ({
  SERVICE_DELAY_MS: 0,
  simulateLatency: () => Promise.resolve(),
}));

beforeEach(() => {
  window.localStorage.clear();
});
