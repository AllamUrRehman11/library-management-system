'use client';

// useLoader: runs a service call when a screen opens, and again whenever one of the named events fires.
// Screens stay in step with every tab, because the event bus carries the changes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { eventBus } from '@/lib/events/event-bus';

/**
 * @param {() => Promise<any>} load   The service call to run.
 * @param {string[]} [events]         Event names that trigger a reload. Pass a constant array.
 * @param {any[]} [deps]             Values that reload the data when they change.
 * @returns {{data:any, error:string, reload:()=>void}}
 */
const NO_EVENTS = [];

export function useLoader(load, events = NO_EVENTS, deps = NO_EVENTS) {
  const [state, setState] = useState({ data: null, error: '' });
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(() => {
    Promise.resolve()
      .then(() => loadRef.current())
      .then((data) => setState({ data, error: '' }))
      .catch((err) => setState((previous) => ({ ...previous, error: err.message })));
  }, []);

  // Compare the event names as text, so an inline array literal does not restart the effect on every render.
  const eventKey = events.join('|');
  // Runs again when any dependency changes (for example, the member picked on the screen).
  useEffect(() => {
    reload();
    const names = eventKey ? eventKey.split('|') : [];
    const offs = names.map((name) => eventBus.subscribe(name, reload));
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, eventKey, ...deps]);

  return { data: state.data, error: state.error, reload };
}
