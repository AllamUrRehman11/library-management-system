'use client';

// Suggestions (FR-Q2, FR-Q3, FR-Q4): accept or reject with a reason, merge duplicates, and raise a purchase order.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { money } from '@/lib/utils/format';

const TONE = { suggested: 'queued', accepted: 'held', ordered: 'held', received: 'available', rejected: 'expired', merged: 'expired' };
const ORDER_FORM = { vendorId: '', quantity: 1, unitPrice: '', expectedDate: '' };

export default function Suggestions() {
  const actor = authService.getSession();
  const list = useLoader(() => acquisitionService.listSuggestions(actor), ['acquisition:changed']);
  const vendors = useLoader(() => acquisitionService.listVendors(actor));
  const [reasons, setReasons] = useState({});
  const [mergeInto, setMergeInto] = useState({});
  const [picked, setPicked] = useState([]);
  const [order, setOrder] = useState(ORDER_FORM);
  const { notice, run } = useNotice();
  const accepted = (list.data ?? []).filter((s) => s.state === 'accepted');

  // One purchase order holds one book, so the officer picks one accepted suggestion at a time.
  function pick(id) {
    setPicked([id]);
  }

  return (
    <>
      <NoticeBar notice={notice} />
      <Section title="Suggested books" hint="Accept or reject each suggestion. A rejection needs a reason.">
        {list.data?.length === 0 && <NoRows />}
        {list.data?.map((s) => (
          <div key={s.id} className="card-form">
            <div className="toolbar">
              <strong>{s.title}</strong> <span className="muted small">by {s.author}{s.isbn ? `, ${s.isbn}` : ''}, suggested by {s.suggestedByName}</span>
              <Badge tone={TONE[s.state]}>{s.state}</Badge>
            </div>
            {s.reason && <p className="small">{s.reason}</p>}
            {s.state === 'suggested' && (
              <div className="row-actions">
                <input className="input input-compact" placeholder="Reason (needed to reject)" value={reasons[s.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [s.id]: e.target.value })} />
                <button className="btn btn-small" onClick={() => run(() => acquisitionService.review({ actor, suggestionId: s.id, accept: true }), 'Accepted.', () => list.reload())}>Accept</button>
                <button className="btn btn-secondary btn-small" onClick={() => run(() => acquisitionService.review({ actor, suggestionId: s.id, accept: false, reason: reasons[s.id] }), 'Rejected and the member was told.', () => list.reload())}>Reject</button>
                <select className="input input-compact" value={mergeInto[s.id] ?? ''} onChange={(e) => setMergeInto({ ...mergeInto, [s.id]: e.target.value })} aria-label="Merge into">
                  <option value="">Merge into...</option>
                  {(list.data ?? []).filter((x) => x.id !== s.id && x.state !== 'merged').map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                </select>
                <button className="btn btn-secondary btn-small" disabled={!mergeInto[s.id]} onClick={() => run(() => acquisitionService.merge({ actor, duplicateId: s.id, targetId: mergeInto[s.id] }), 'Merged.', () => list.reload())}>Merge</button>
              </div>
            )}
            {s.state === 'accepted' && (
              <label className="small"><input type="radio" name="order-pick" checked={picked.includes(s.id)} onChange={() => pick(s.id)} /> Order this book</label>
            )}
          </div>
        ))}
      </Section>

      <Section title="Raise a purchase order" hint="Orders above the approval amount wait for the admin. Pick one accepted suggestion above.">
        <div className="form-grid">
          <div className="field"><label>Vendor</label>
            <select className="input" value={order.vendorId} onChange={(e) => setOrder({ ...order, vendorId: e.target.value })}>
              <option value="">Choose a vendor</option>
              {vendors.data?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div className="field"><label>Quantity</label><input className="input" type="number" min="1" value={order.quantity} onChange={(e) => setOrder({ ...order, quantity: e.target.value })} /></div>
          <div className="field"><label>Unit price (PKR)</label><input className="input" type="number" min="0" value={order.unitPrice} onChange={(e) => setOrder({ ...order, unitPrice: e.target.value })} /></div>
          <div className="field"><label>Expected date</label><input className="input" type="date" value={order.expectedDate} onChange={(e) => setOrder({ ...order, expectedDate: e.target.value })} /></div>
        </div>
        <p className="small">Total: {money(Number(order.quantity) * Number(order.unitPrice) || 0)}</p>
        <button className="btn" disabled={picked.length !== 1 || !order.vendorId}
          onClick={() => {
            const first = accepted.find((s) => picked.includes(s.id));
            return run(() => acquisitionService.createOrder({ actor, ...order, suggestionIds: picked, title: first?.title ?? '', author: first?.author ?? '', isbn: first?.isbn ?? '' }),
              (o) => (o.state === 'pending_approval' ? 'Order sent to the admin for approval.' : 'Order placed with the vendor.'),
              () => { setPicked([]); setOrder(ORDER_FORM); list.reload(); });
          }}>
          Place order for the selected book
        </button>
      </Section>
    </>
  );
}
