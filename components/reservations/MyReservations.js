'use client';

// MyReservations: a member's own holds and queue entries, as cards. Shows the queue position, the pickup deadline and a cancel button.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { reservationService } from '@/lib/services/reservation-service';
import { authService } from '@/lib/services/auth-service';
import { eventBus } from '@/lib/events/event-bus';
import { formatDate } from '@/lib/utils/format';

const STATE_LABEL = {
  queued: { text: 'In queue', css: 'badge-queued' },
  held: { text: 'Ready to collect', css: 'badge-held' },
  collected: { text: 'Collected', css: 'badge-collected' },
  expired: { text: 'Expired', css: 'badge-expired' },
  cancelled: { text: 'Cancelled', css: 'badge-cancelled' },
};

export default function MyReservations() {
  const [session, setSession] = useState(null);
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback((userId) => {
    reservationService
      .listForMember(userId)
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    const current = authService.getSession();
    setSession(current);
    if (current) load(current.userId);

    // Refresh when a hold is ready, expires or is cancelled, in this tab or another one.
    const off = eventBus.subscribe('reservation:changed', () => {
      if (current) load(current.userId);
    });
    const offClock = eventBus.subscribe('clock:changed', () => {
      if (current) load(current.userId);
    });
    return () => {
      off();
      offClock();
    };
  }, [load]);

  async function cancel(item) {
    setError('');
    setNotice('');
    try {
      await reservationService.cancel({
        reservationId: item.id,
        actorId: session.userId,
        actorRole: session.role,
      });
      setNotice('Reservation cancelled.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (items === null && !error) {
    return (
      <div className="title-grid">
        {[0, 1].map((item) => (
          <div key={item} className="skeleton" />
        ))}
      </div>
    );
  }

  return (
    <section>
      {notice && <p className="notice notice-ok">{notice}</p>}
      {error && <p className="error">{error}</p>}

      {items && items.length === 0 && (
        <div className="mp-empty">
          <span className="mp-empty-icon">🔖</span>
          <h4>No reservations yet</h4>
          <p>
            Find a book with no copy on the shelf in the <Link href="/portal/member">Library</Link>, and reserve it there.
          </p>
        </div>
      )}

      {items && items.length > 0 && (
        <div className="mp-res-list">
          {items.map((item) => {
            const label = STATE_LABEL[item.state] ?? { text: item.state, css: 'badge-queued' };
            const canCancel = item.state === 'queued' || item.state === 'held';
            return (
              <article key={item.id} className="mp-res" data-state={item.state}>
                <span className="mp-res-stripe" aria-hidden="true" />
                <div>
                  <h4>{item.titleName}</h4>
                  <p className="mp-res-detail">
                    {item.state === 'queued' && `You are number ${item.position} in the queue.`}
                    {item.state === 'held' && `A copy is waiting for you. Collect it by ${formatDate(item.holdUntil)}.`}
                    {item.state === 'expired' && 'The hold passed to the next member.'}
                    {item.state === 'collected' && 'Issued to you.'}
                    {item.state === 'cancelled' && 'You cancelled this reservation.'}
                  </p>
                </div>
                <div className="mp-res-side">
                  <span className={`badge ${label.css}`}>{label.text}</span>
                  {item.state === 'queued' && <span className="mp-queue-pos">Position {item.position}</span>}
                  {canCancel && (
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => cancel(item)}>
                      Cancel
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
