'use client';

// Members and holds, laid out as the members prototype.
// Member chips sit in one row. Below them, three boxes side by side: the account (fines, payments, waiver
// request), books on loan (lost or damaged), and the reservation queues (expired holds can be passed on).
// A lost book shows the charge (price plus the processing fee) before the second click confirms it.
import { useEffect, useRef, useState } from 'react';
import { circulationService } from '@/lib/services/circulation-service';
import { fineService } from '@/lib/services/fine-service';
import { reservationService } from '@/lib/services/reservation-service';
import { accountService } from '@/lib/services/account-service';
import { catalogService } from '@/lib/services/catalog-service';
import { rulesService } from '@/lib/services/rules-service';
import { clockService } from '@/lib/services/clock-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { formatDate, money } from '@/lib/utils/format';

const LEDGER_EVENTS = ['loan:changed', 'fine:changed', 'reservation:changed', 'clock:changed'];

export default function MemberLookup() {
  const actor = authService.getSession();
  const [memberId, setMemberId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [reason, setReason] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [armedLost, setArmedLost] = useState(null); // loan id waiting for a second click
  const { notice, run } = useNotice();
  const dialogRef = useRef(null);

  // Open the receipt as a modal when a payment is recorded.
  useEffect(() => {
    if (receipt && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, [receipt]);

  const members = useLoader(() => accountService.listMembers(actor));
  const member = members.data?.find((m) => m.id === memberId) ?? null;
  const fines = useLoader(() => (memberId ? fineService.listForMember(actor, memberId) : Promise.resolve([])), LEDGER_EVENTS, [memberId]);
  const loans = useLoader(
    () => (memberId ? circulationService.listLoans(actor, { memberId, activeOnly: true }) : Promise.resolve([])),
    LEDGER_EVENTS,
    [memberId]
  );
  const holds = useLoader(() => reservationService.listActive(), LEDGER_EVENTS);
  const titles = useLoader(() => catalogService.listTitles(), LEDGER_EVENTS);
  const rules = useLoader(() => rulesService.getRules(actor));

  const priceOf = Object.fromEntries((titles.data ?? []).map((t) => [t.id, t.price]));
  const lostFee = rules.data?.library?.lostProcessingFee ?? 0;

  const owed = (fines.data ?? []).reduce((sum, f) => sum + f.owed, 0);
  const payableFine = (fines.data ?? []).find((f) => f.owed > 0 && f.waiver?.state !== 'pending') ?? null;
  const waiverPending = (fines.data ?? []).some((f) => f.waiver?.state === 'pending');

  async function advanceDay() {
    await run(() => clockService.advanceDays(1), 'Moved the demo date forward 1 day.');
  }

  async function pay() {
    await run(
      () => fineService.recordPayment({ actor, memberId, amount: payAmount }),
      'Payment recorded.',
      (r) => {
        setReceipt({ ...r, memberName: member?.fullName ?? '' });
        setPayAmount('');
      }
    );
  }

  async function requestWaiver() {
    if (!payableFine) return;
    await run(
      () => fineService.requestWaiver({ actor, fineId: payableFine.id, reason }),
      'Waiver requested. The admin will decide.',
      () => setReason('')
    );
  }

  async function markLost(loan) {
    if (armedLost !== loan.id) {
      setArmedLost(loan.id);
      return;
    }
    setArmedLost(null);
    await run(
      () => circulationService.markLost({ actor, copyId: loan.copyId }),
      (r) => (r.fine ? `Marked lost. Charged ${money(r.fine.amount)} (book price plus processing fee).` : 'Marked lost.')
    );
  }

  async function markDamaged(loan) {
    await run(() => circulationService.markDamaged({ actor, copyId: loan.copyId }), 'Marked damaged. It stays off the shelf until repaired.');
  }

  async function passOn(hold) {
    await run(
      () => reservationService.cancel({ reservationId: hold.id, actorId: actor.userId, actorRole: actor.role }),
      'Hold cancelled. The next member in the queue is offered the copy.'
    );
  }

  // Group the holds and queue entries by title.
  const byTitle = {};
  (holds.data ?? []).forEach((h) => {
    (byTitle[h.titleName] ??= []).push(h);
  });

  return (
    <>
      <div className="desk-head">
        <div className="desk-title">
          <h1>Members and holds</h1>
          <p>Librarian Portal</p>
        </div>
        <div className="date-pill">
          Demo date <b>{formatDate(clockService.now())}</b>
          <button type="button" className="btn-secondary btn-small" onClick={advanceDay}>+1 day</button>
        </div>
      </div>

      <section className="panel">
        <h3>Members</h3>
        {members.error && <p className="error">{members.error}</p>}
        <div className="member-chips">
          {members.data?.map((m) => (
            <button
              key={m.id}
              type="button"
              className={m.id === memberId ? 'on' : ''}
              onClick={() => {
                setMemberId(m.id);
                setReceipt(null);
                setArmedLost(null);
              }}
            >
              {m.fullName}
            </button>
          ))}
        </div>
      </section>

      <NoticeBar notice={notice} />

      <div className="ledger-grid">
        <section className="box">
          <h3>Account</h3>
          {!memberId && <p className="muted">Pick a member to see their account.</p>}
          {memberId && (
            <>
              <div className="due-card">
                <span className="small">{member?.fullName} owes</span>
                <b>{money(owed)}</b>
                <span className="small">unpaid fines</span>
                <div className="meter"><div style={{ width: `${Math.min(100, (owed / 500) * 100)}%` }} /></div>
              </div>

              {owed > 0 ? (
                <div className="form-grid" style={{ marginTop: 12 }}>
                  <div className="field">
                    <label htmlFor="pay-amount">Amount received (PKR)</label>
                    <input id="pay-amount" className="input" type="number" min="1" max={owed} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                  </div>
                  <button type="button" className="btn" disabled={!payAmount} onClick={pay}>Record payment</button>
                </div>
              ) : (
                <p className="small" style={{ marginTop: 12 }}>✅ No fines to pay.</p>
              )}

              {owed > 0 && waiverPending && <p className="small">⏳ A waiver request is waiting for the admin.</p>}
              {owed > 0 && !waiverPending && payableFine && (
                <div className="form-grid" style={{ marginTop: 12 }}>
                  <div className="field field-wide">
                    <label htmlFor="waiver-reason">Reason for waiver</label>
                    <input id="waiver-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <button type="button" className="btn-secondary" disabled={reason.trim().length < 5} onClick={requestWaiver}>Request waiver</button>
                </div>
              )}

              {fines.data?.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  {fines.data.map((f) => (
                    <p key={f.id} className="small">
                      {formatDate(f.createdAt)} · {f.reason === 'lost' ? 'Lost book' : 'Late return'} · {money(f.amount)} · owed {money(f.owed)} ({f.status})
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section className="box">
          <h3>Books on loan</h3>
          {!memberId && <p className="muted">Pick a member to see the books they have.</p>}
          {memberId && loans.error && <p className="error">{loans.error}</p>}
          {memberId && loans.data?.length === 0 && <p className="muted">No books on loan.</p>}
          {memberId &&
            loans.data?.map((l) => {
              const charge = (priceOf[l.titleId] ?? 0) + lostFee;
              return (
                <div key={l.id} className="loan-item">
                  <b>{l.titleName}</b> · {l.barcode}
                  <br />
                  <span className="small muted">Due {formatDate(l.dueAt)}{l.overdue ? ` · overdue ${l.daysOverdue} day(s)` : ''}</span>
                  <div className="row-actions">
                    <button type="button" className="btn-secondary btn-small" onClick={() => markLost(l)}>
                      {armedLost === l.id ? `Confirm: charge ${money(charge)}` : 'Mark lost'}
                    </button>
                    <button type="button" className="btn-secondary btn-small" onClick={() => markDamaged(l)}>Mark damaged</button>
                  </div>
                </div>
              );
            })}
        </section>

        <section className="box">
          <h3>Reservation queues</h3>
          {holds.error && <p className="error">{holds.error}</p>}
          {Object.keys(byTitle).length === 0 && <p className="muted">No one is waiting for a book.</p>}
          {Object.entries(byTitle).map(([titleName, entries]) => {
            const expired = entries.filter((e) => e.state === 'expired');
            const held = entries.find((e) => e.state === 'held');
            return (
              <div key={titleName} className="loan-item">
                <b>{titleName}</b>
                <div className="queue-row">
                  {entries.map((e, k) => (
                    <span key={e.id} className="person" style={{ animationDelay: `${k * 0.1}s` }}>
                      {e.state === 'held' ? 'Held for ' : e.state === 'expired' ? 'Expired: ' : `${e.position}. `}
                      {e.memberName}
                    </span>
                  ))}
                </div>
                {held && <p className="small muted">Held until {formatDate(held.holdUntil)}</p>}
                {expired.map((e) => (
                  <div key={e.id} className="row-actions">
                    <span className="error" style={{ margin: 0 }}>⚠️ Hold expired for {e.memberName}</span>
                    <button type="button" className="btn-secondary btn-small" onClick={() => passOn(e)}>Cancel and pass on</button>
                  </div>
                ))}
              </div>
            );
          })}
        </section>
      </div>

      <dialog ref={dialogRef} onClose={() => setReceipt(null)} aria-label="Payment receipt">
        {receipt && (
          <div className="receipt">
            <b>THE MODERN ARCHIVE</b>
            <br />
            Fine receipt · {receipt.receiptNo}
            <hr />
            Member: {receipt.memberName}
            {receipt.applied.map((a, i) => (
              <div key={i}>{a.reason === 'lost' ? 'Lost book' : 'Late return'}: {money(a.amount)}</div>
            ))}
            <div>Paid: {money(receipt.amount)}</div>
            <div>Balance: {money(receipt.balanceLeft)}</div>
            <span className="stamp ok">PAID</span>
            <div className="row-actions no-print">
              <button type="button" className="btn-secondary btn-small" onClick={() => window.print()}>Print</button>
              <button type="button" className="btn btn-small" onClick={() => dialogRef.current?.close()}>Close</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
