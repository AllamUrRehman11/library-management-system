'use client';

// Purchase orders (FR-Q5, FR-Q7): see every order, flag late ones, and mark an order as received.
// Receiving adds the book to the catalogue and tells the members who suggested it.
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

  return (
    <Section title="Purchase orders" hint="An ordered book that has passed its expected date is flagged late, and the librarians are told.">
      <NoticeBar notice={notice} />
      {orders.data?.length === 0 && <NoRows text="No purchase orders yet." />}
      {orders.data?.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Book</th><th>Vendor</th><th>Qty</th><th>Total</th><th>Expected</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {orders.data.map((o) => (
                <tr key={o.id}>
                  <td>{o.title}</td>
                  <td>{o.vendorName}</td>
                  <td>{o.quantity}</td>
                  <td>{money(o.total)}</td>
                  <td>{formatDate(o.expectedDate)}</td>
                  <td>
                    <Badge tone={TONE[o.state]}>{o.state.replace('_', ' ')}</Badge>
                    {o.late && <> <Badge tone="expired">Late</Badge></>}
                  </td>
                  <td>
                    {o.state === 'ordered' && (
                      <button className="btn btn-small" onClick={() => run(() => acquisitionService.markReceived({ actor, orderId: o.id }), 'Received. The book is now in the catalogue.', () => orders.reload())}>
                        Mark received
                      </button>
                    )}
                    {o.state === 'pending_approval' && <span className="muted small">Waiting for admin</span>}
                    {o.state === 'received' && <span className="muted small">Added as {o.createdTitleId}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
