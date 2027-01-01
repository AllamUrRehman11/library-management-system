'use client';

// DemoClockPanel: the admin's controls for the demo clock. Moving the date forward tests due dates and holds quickly.

import { useEffect, useState } from 'react';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { formatDate } from '@/lib/utils/format';

export default function DemoClockPanel() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    clockService.getState().then(setState).catch((err) => setError(err.message));
    return eventBus.subscribe('clock:changed', setState);
  }, []);

  // Runs one clock action, and shows its result or its error.
  async function run(action, doneText) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const next = await action();
      setState(next);
      setMessage(doneText);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel clock-panel">
      <h3>Demo clock</h3>
      <p className="muted">Every deadline, hold and reminder follows this date. Move it forward to test the rules quickly.</p>

      <p className="clock-date">{state ? formatDate(state.date) : 'Loading...'}</p>

      <div className="clock-controls">
        <button type="button" className="btn" disabled={busy} onClick={() => run(() => clockService.advanceDays(1), 'Moved forward 1 day.')}>
          +1 day
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => run(() => clockService.advanceDays(7), 'Moved forward 7 days.')}>
          +7 days
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !state || state.offsetDays === 0}
          onClick={() => run(() => clockService.reset(), 'Clock reset to today.')}
        >
          Reset
        </button>
      </div>

      {error && <p className="error">{error}</p>}
      {message && <p className="muted">{message}</p>}
    </section>
  );
}
