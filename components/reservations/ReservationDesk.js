'use client';

// ReservationDesk: the librarian's view of the hold queue.
// Shows every open hold and queue entry, collects held copies, cancels expired holds,
// and checks in a returned copy (the return step, which hands the copy to the next member).

import { useCallback, useEffect, useState } from 'react';
import { reservationService } from '@/lib/services/reservation-service';
import { catalogService } from '@/lib/services/catalog-service';
import { authService } from '@/lib/services/auth-service';
import { eventBus } from '@/lib/events/event-bus';
import { formatDate } from '@/lib/utils/format';
import EmptyState from '@/components/ui/EmptyState';

const STATE_LABEL = {
  queued: { text: 'In queue', css: 'badge-queued' },
  held: { text: 'Held for pickup', css: 'badge-held' },
  expired: { text: 'Expired', css: 'badge-expired' },
};

const FILTERS = [
  { value: 'open', label: 'Open (queue and holds)' },
  { value: 'held', label: 'Held for pickup' },
  { value: 'queued', label: 'In queue' },
  { value: 'expired', label: 'Expired' },
  { value: 'all', label: 'All' },
];

export default function ReservationDesk() {
  const [session, setSession] = useState(null);
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('open');
  const [titles, setTitles] = useState([]);
  const [releaseTitle, setReleaseTitle] = useState('');
  const [loanedCopies, setLoanedCopies] = useState([]);
  const [releaseCopy, setReleaseCopy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    reservationService
      .listActive()
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    setSession(authService.getSession());
    load();
    catalogService
      .listTitles()
      .then(setTitles)
      .catch(() => {});

    const offReservations = eventBus.subscribe('reservation:changed', load);
    const offClock = eventBus.subscribe('clock:changed', load);
    return () => {
      offReservations();
      offClock();
    };
  }, [load]);

  // When a title is picked for check-in, list its copies that are on loan.
  useEffect(() => {
    setReleaseCopy('');
    if (!releaseTitle) {
      setLoanedCopies([]);
      return;
    }
    catalogService
      .getTitle(releaseTitle)
      .then((title) => setLoanedCopies(title.copies.filter((copy) => copy.status === 'on_loan')))
      .catch((err) => setError(err.message));
  }, [releaseTitle, items]);

  // Runs one desk action and shows the result.
  async function run(action, doneText) {
    setError('');
    setNotice('');
    try {
      await action();
      setNotice(doneText);
    } catch (err) {
      setError(err.message);
    }
  }

  async function checkInCopy() {
    await run(
      () => reservationService.releaseCopy({ copyId: releaseCopy, actorRole: session.role }),
      'Copy checked in. If someone is waiting, it is now held for them.'
    );
  }

  const visible = (items ?? []).filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'open') return item.state === 'queued' || item.state === 'held';
    return item.state === filter;
  });

  return (
    <section>
      {notice && <p className="notice notice-ok">{notice}</p>}
      {error && <p className="error">{error}</p>}

      <div className="filter-row">
        <select className="input" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter reservations">
          {FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="muted small">{visible.length} shown</span>
      </div>

      {items === null && !error && <div className="skeleton" />}

      {items && visible.length === 0 && (
        <EmptyState title="Nothing to show" text="No reservations match this filter." />
      )}

      {items && visible.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Book</th>
                <th>Member</th>
                <th>Status</th>
                <th>Details</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const label = STATE_LABEL[item.state] ?? { text: item.state, css: 'badge-queued' };
                return (
                  <tr key={item.id}>
                    <td>{item.titleName}</td>
                    <td>{item.memberName}</td>
                    <td>
                      <span className={`badge ${label.css}`}>{label.text}</span>
                    </td>
                    <td className="muted">
                      {item.state === 'queued' && `Position ${item.position}`}
                      {item.state === 'held' && `Hold until ${formatDate(item.holdUntil)}`}
                      {item.state === 'expired' && 'Pickup date passed'}
                    </td>
                    <td>
                      <div className="row-actions">
                        {item.state === 'held' && (
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() =>
                              run(
                                () => reservationService.markCollected({ reservationId: item.id, actorRole: session.role }),
                                'Marked as collected. The copy is now on loan.'
                              ).then(() => load())
                            }
                          >
                            Mark collected
                          </button>
                        )}
                        {(item.state === 'queued' || item.state === 'held' || item.state === 'expired') && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() =>
                              run(
                                () =>
                                  reservationService.cancel({
                                    reservationId: item.id,
                                    actorId: session.userId,
                                    actorRole: session.role,
                                  }),
                                'Reservation cancelled.'
                              )
                            }
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="section-title">Check in a returned copy</h3>
      <p className="muted">
        Pick the title and the copy that came back. If a member is waiting, the copy is held for them for the hold period.
      </p>
      <div className="release-panel">
        <select className="input" value={releaseTitle} onChange={(event) => setReleaseTitle(event.target.value)} aria-label="Title">
          <option value="">Choose a title</option>
          {titles.map((title) => (
            <option key={title.id} value={title.id}>
              {title.title}
            </option>
          ))}
        </select>
        <select className="input" value={releaseCopy} onChange={(event) => setReleaseCopy(event.target.value)} aria-label="Copy" disabled={loanedCopies.length === 0}>
          <option value="">{releaseTitle && loanedCopies.length === 0 ? 'No copies on loan' : 'Choose a copy'}</option>
          {loanedCopies.map((copy) => (
            <option key={copy.id} value={copy.id}>
              {copy.barcode} ({copy.shelfLocation})
            </option>
          ))}
        </select>
        <button type="button" className="btn" disabled={!releaseCopy} onClick={checkInCopy}>
          Check in copy
        </button>
      </div>
    </section>
  );
}
