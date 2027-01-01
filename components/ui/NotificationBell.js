'use client';

// NotificationBell: the bell in the top bar. It shows unread notices for the logged-in member.
// It refreshes when a new notice is created, in this tab or in another open tab.

import { useCallback, useEffect, useState } from 'react';
import { notificationService } from '@/lib/services/notification-service';
import { eventBus } from '@/lib/events/event-bus';
import { formatDate } from '@/lib/utils/format';

export default function NotificationBell({ userId }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    if (!userId) return;
    notificationService
      .listForUser(userId)
      .then(setItems)
      .catch((err) => setError(err.message));
  }, [userId]);

  useEffect(() => {
    load();
    return eventBus.subscribe('notification:new', (payload) => {
      if (payload.userId === userId) load();
    });
  }, [userId, load]);

  const unread = items.filter((item) => !item.read).length;

  async function markAllRead() {
    try {
      await notificationService.markAllRead(userId);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!userId) return null;

  return (
    <div className="bell">
      <button
        type="button"
        className="btn btn-secondary bell-btn"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications, ${unread} unread`}
      >
        <span aria-hidden="true">🔔</span>
        {unread > 0 && <span className="bell-count">{unread}</span>}
      </button>

      {open && (
        <div className="bell-panel">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="link-btn" onClick={markAllRead}>
                Mark all read
              </button>
            )}
          </div>

          {error && <p className="error">{error}</p>}

          {items.length === 0 ? (
            <p className="muted">No notifications yet.</p>
          ) : (
            <ul className="bell-list">
              {items.map((item) => (
                <li key={item.id} className={item.read ? '' : 'unread'}>
                  <span>{item.message}</span>
                  <span className="muted small">{formatDate(item.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
