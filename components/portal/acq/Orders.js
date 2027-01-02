'use client';

// Purchase orders (FR-Q5, FR-Q7): see every order, flag late ones, and mark an order as received.
// Receiving adds the book to the catalogue and tells the members who suggested it.
// Each order is a card: the book and vendor on the left, the numbers in the middle, the status and action on the right.
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { money, formatDate } from '@/lib/utils/format';

const TONE = { pending_approval: 'queued', approved: 'held', ordered: 'held', received: 'available', rejected: 'expired' };
const ORDER_EVENTS = ['order:changed', 'clock:changed'];

export default function Orders() {
  const actor = authService.getSession();
  const orders = useLoader(() => acquisitionService.listOrders(actor), ORDER_EVENTS);
  const { notice, run } = useNotice();
  const list = orders.data ?? [];

  const counts = {
    waiting: list.filter((o) => o.state === 'pending_approval').length,
    ordered: list.filter((o) => o.state === 'ordered').length,
    received: list.filter((o) => o.state === 'received').length,
    late: list.filter((o) => o.late).length,
  };

  return (
    <Section title="Purchase orders" hint="An ordered book that has passed its expected date is flagged late, and the librarians are told.">
      <NoticeBar notice={notice} />
      {list.length > 0 && (
        <div className="po-summary">
          <div><span>Waiting for admin</span><b>{counts.waiting}</b></div>
          <div><span>On order</span><b>{counts.ordered}</b></div>
          <div><span>Received</span><b>{counts.received}</b></div>
          <div className={counts.late ? 'late' : ''}><span>Late</span><b>{counts.late}</b></div>
        </div>
      )}
      {list.length === 0 && <NoRows text="No purchase orders yet." />}
      <div className="po-list">
        {list.map((o, i) => (
          <article key={o.id} className={`po-card${o.late ? ' is-late' : ''}`} style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="po-main">
              <h4>{o.title}</h4>
              <span className="muted small">{o.vendorName}</span>
            </div>
            <dl className="po-meta">
              <div><dt>Qty</dt><dd>{o.quantity}</dd></div>
              <div><dt>Total</dt><dd>{money(o.total)}</dd></div>
              <div><dt>Expected</dt><dd>{formatDate(o.expectedDate)}</dd></div>
            </dl>
            <div className="po-side">
              <div className="po-badges">
                <Badge tone={TONE[o.state]}>{o.state.replace('_', ' ')}</Badge>
                {o.late && <Badge tone="expired">Late</Badge>}
              </div>
              {o.state === 'ordered' && (
                <button className="btn btn-small" onClick={() => run(() => acquisitionService.markReceived({ actor, orderId: o.id }), 'Received. The book is now in the catalogue.', () => orders.reload())}>
                  Mark received
                </button>
              )}
              {o.state === 'pending_approval' && <span className="muted small">Waiting for admin</span>}
              {o.state === 'received' && <span className="muted small">Added as {o.createdTitleId}</span>}
            </div>
          </article>
        ))}
      </div>
    </Section>
  );
}
