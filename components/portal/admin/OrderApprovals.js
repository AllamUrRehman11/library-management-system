'use client';

// Purchase orders above the approval amount (FR-A10). The admin approves or rejects them.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows } from '@/components/portal/ui';
import { money } from '@/lib/utils/format';

const ORDER_EVENTS = ['order:changed'];

export default function OrderApprovals() {
  const actor = authService.getSession();
  const orders = useLoader(() => acquisitionService.listOrders(actor), ORDER_EVENTS);
  const [notes, setNotes] = useState({});
  const { notice, run } = useNotice();
  const pending = (orders.data ?? []).filter((o) => o.state === 'pending_approval');

  return (
    <Section title="Waiting for approval" hint="Orders above the approval amount in the rules.">
      <NoticeBar notice={notice} />
      {pending.length === 0 && <NoRows text="No orders are waiting for you." />}
      {pending.map((o) => (
        <div key={o.id} className="toolbar">
          <span>{o.title} from {o.vendorName}: {o.quantity} x {money(o.unitPrice)} = <strong>{money(o.total)}</strong></span>
          <input className="input input-compact" placeholder="Note" value={notes[o.id] ?? ''} onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })} />
          <button className="btn btn-small" onClick={() => run(() => acquisitionService.decideOrder({ actor, orderId: o.id, approve: true, note: notes[o.id] }), 'Order approved and sent to the vendor.', () => orders.reload())}>Approve</button>
          <button className="btn btn-secondary btn-small" onClick={() => run(() => acquisitionService.decideOrder({ actor, orderId: o.id, approve: false, note: notes[o.id] }), 'Order rejected.', () => orders.reload())}>Reject</button>
        </div>
      ))}
    </Section>
  );
}
