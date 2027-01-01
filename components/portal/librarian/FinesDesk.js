'use client';

// Fines desk (FR-L8, FR-L10): take a payment and print a receipt, and ask the admin to waive a fine.
import { useState } from 'react';
import { fineService } from '@/lib/services/fine-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import MemberPicker from '@/components/portal/librarian/MemberPicker';
import { money, formatDate } from '@/lib/utils/format';

const FINE_EVENTS = ['fine:changed'];

export default function FinesDesk() {
  const actor = authService.getSession();
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [reasons, setReasons] = useState({});
  const fines = useLoader(() => (memberId ? fineService.listForMember(actor, memberId) : Promise.resolve([])), FINE_EVENTS, [memberId]);
  const payments = useLoader(() => fineService.listPayments(actor), FINE_EVENTS);
  const { notice, run } = useNotice();
  const owed = (fines.data ?? []).reduce((sum, f) => sum + f.owed, 0);

  return (
    <>
      <Section title="Take a payment" hint="Pick the member. Payments go to the oldest fines first.">
        <div className="form-grid">
          <div className="field"><label>Member</label><MemberPicker actor={actor} value={memberId} onChange={(v) => { setMemberId(v); setReceipt(null); }} /></div>
          <div className="field"><label>Amount (PKR)</label><input className="input" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          <div className="field"><label>Owed now</label><input className="input" value={memberId ? money(owed) : '-'} readOnly /></div>
        </div>
        <button className="btn" disabled={!memberId || !amount}
          onClick={() => run(() => fineService.recordPayment({ actor, memberId, amount }), (r) => `Payment received. Receipt ${r.receiptNo}.`, (r) => { setReceipt(r); setAmount(''); fines.reload(); })}>
          Record payment
        </button>
        <NoticeBar notice={notice} />
        {receipt && <Receipt receipt={receipt} />}
      </Section>

      {memberId && (
        <Section title="Fines for this member">
          {fines.data?.length === 0 && <NoRows text="No fines." />}
          {fines.data?.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Date</th><th>Reason</th><th>Amount</th><th>Owed</th><th>Status</th><th>Waiver</th></tr></thead>
                <tbody>
                  {fines.data.map((f) => (
                    <tr key={f.id}>
                      <td>{formatDate(f.createdAt)}</td>
                      <td>{f.reason}</td>
                      <td>{money(f.amount)}</td>
                      <td>{money(f.owed)}</td>
                      <td><Badge tone={f.status === 'paid' ? 'available' : 'queued'}>{f.status}</Badge></td>
                      <td>
                        {f.owed > 0 && !f.waiver && (
                          <div className="row-actions">
                            <input className="input input-compact" placeholder="Reason for waiver" value={reasons[f.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [f.id]: e.target.value })} />
                            <button className="btn btn-secondary btn-small" onClick={() => run(() => fineService.requestWaiver({ actor, fineId: f.id, reason: reasons[f.id] }), 'Waiver sent to the admin.', () => fines.reload())}>
                              Request waiver
                            </button>
                          </div>
                        )}
                        {f.waiver && <span className="small">{f.waiver.state}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      )}

      <Section title="Recent payments">
        {payments.data?.length === 0 && <NoRows />}
        {payments.data?.slice(0, 20).map((p) => (
          <p key={p.id} className="small">{formatDate(p.createdAt)}: {p.receiptNo}, {p.memberName}, {money(p.amount)}</p>
        ))}
      </Section>
    </>
  );
}

/** A printable receipt for one payment (FR-L8). */
export function Receipt({ receipt }) {
  return (
    <div className="receipt" aria-label="Receipt">
      <strong>Library receipt {receipt.receiptNo}</strong>
      <p className="small">{formatDate(receipt.createdAt)}, {receipt.memberName}</p>
      <ul>
        {receipt.applied.map((a) => (
          <li key={a.fineId} className="small">{a.reason} fine: {money(a.amount)}</li>
        ))}
      </ul>
      <p>Paid {money(receipt.amount)}. Balance {money(receipt.balanceLeft)}.</p>
      <button className="btn btn-secondary btn-small no-print" onClick={() => window.print()}>Print receipt</button>
    </div>
  );
}
