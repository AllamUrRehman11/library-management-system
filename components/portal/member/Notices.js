'use client';

// Notices (FR-S7): every message the library sent me, newest first, with an icon for each kind.
import { notificationService } from '@/lib/services/notification-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { formatDate } from '@/lib/utils/format';

const KIND = {
  reservation_ready: { icon: '📗', label: 'Ready to collect', color: '#3d9a78' },
  reservation_expired: { icon: '⏳', label: 'Hold expired', color: '#d0564c' },
  due_soon: { icon: '📅', label: 'Due soon', color: '#4f7fc9' },
  overdue: { icon: '⏰', label: 'Overdue', color: '#d0564c' },
  fine_added: { icon: '💰', label: 'Fine added', color: '#c98a2e' },
  fine_paid: { icon: '🧾', label: 'Payment received', color: '#3d9a78' },
  waiver_decided: { icon: '⚖️', label: 'Waiver decision', color: '#4f7fc9' },
  acquisition_decision: { icon: '💡', label: 'Suggestion update', color: '#4f7fc9' },
  order_decision: { icon: '📦', label: 'Purchase update', color: '#4f7fc9' },
  loan_issued: { icon: '📖', label: 'Issued', color: '#3d9a78' },
  loan_renewed: { icon: '🔁', label: 'Renewed', color: '#3d9a78' },
  loan_returned: { icon: '✅', label: 'Returned', color: '#3d9a78' },
  ebook_access: { icon: '📱', label: 'E-book', color: '#4f7fc9' },
  general: { icon: '🔔', label: 'Notice', color: '#93701f' },
};

export default function Notices() {
  const actor = authService.getSession();
  const items = useLoader(() => notificationService.listForUser(actor.userId), ['notification:new']);
  const { notice, run } = useNotice();
  const unread = (items.data ?? []).filter((n) => !n.read).length;

  return (
    <section className="box">
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>Notices {unread > 0 && <span className="badge badge-queued">{unread} new</span>}</h3>
        {unread > 0 && (
          <button type="button" className="btn-secondary btn-small" onClick={() => run(() => notificationService.markAllRead(actor.userId), 'All notices marked as read.', () => items.reload())}>
            Mark all as read
          </button>
        )}
      </div>
      <NoticeBar notice={notice} />
      {items.error && <p className="error">{items.error}</p>}
      {items.data?.length === 0 && <p className="muted">🎉 You are all caught up.</p>}

      <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
        {items.data?.map((n, k) => {
          const kind = KIND[n.type] ?? KIND.general;
          return (
            <div key={n.id} className={`box notice-row${n.read ? '' : ' unread'}`} style={{ '--k': kind.color, animationDelay: `${k * 0.08}s`, marginTop: 0 }}>
              <span className="icon" aria-hidden="true">{kind.icon}</span>
              <div>
                <b>{kind.label}</b>
                <p className="small" style={{ margin: 0 }}>{n.message}</p>
                <span className="muted small">{formatDate(n.createdAt)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
