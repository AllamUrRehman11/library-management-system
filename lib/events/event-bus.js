// Event bus (Observer pattern).
// Parts of the app publish events, and screens subscribe to them, so no screen calls another directly.
// A BroadcastChannel also carries every event to the other open tabs, so one tab updates the rest without a refresh.

const CHANNEL_NAME = 'lms-events';

class EventBus {
  constructor() {
    this.listeners = new Map(); // event type -> Set of handler functions
    this.channel = null;

    // BroadcastChannel only exists in the browser, so the server render skips it.
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (message) => {
        // Deliver to this tab's listeners only. Sending it back out here would loop between tabs.
        this._dispatch(message.data.type, message.data.payload);
      };
    }
  }

  /**
   * Listens for an event type.
   * @returns {() => void} Call it to stop listening (use it in a React effect cleanup).
   */
  subscribe(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(handler);
    return () => this.listeners.get(type)?.delete(handler);
  }

  /** Publishes an event to this tab and to every other open tab. Payload must be plain JSON data. */
  emit(type, payload = {}) {
    this._dispatch(type, payload);
    this.channel?.postMessage({ type, payload });
  }

  _dispatch(type, payload) {
    this.listeners.get(type)?.forEach((handler) => {
      try {
        handler(payload);
      } catch (error) {
        // One broken listener must not stop the others.
        console.error(`[event-bus] a listener failed for "${type}"`, error);
      }
    });
  }
}

// Singleton (Design Patterns slide 1): exactly one event bus per tab, because every part of the app
// must publish and subscribe to the same channel. The BroadcastChannel name is the only global state.
export const eventBus = new EventBus();
