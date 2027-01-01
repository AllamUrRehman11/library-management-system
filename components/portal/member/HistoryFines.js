'use client';

// History and fines (FR-S6): my balance, each fine with its calculation, and every book I have read.
import { circulationService } from '@/lib/services/circulation-service';
import { fineService } from '@/lib/services/fine-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { formatDate, money } from '@/lib/utils/format';

const DAY = 24 * 60 * 60 * 1000;
const PALETTE = ['#6b2737', '#1f4d45', '#2b3a67', '#7a5420', '#4a2f55', '#245066'];

export default function HistoryFines() {
  const actor = authService.getSession();
  const fines = useLoader(() => fineService.listForMember(actor, actor.userId), ['fine:changed', 'loan:changed']);
  const loans = useLoader(() => circulationService.listLoans(actor), ['loan:changed']);
  const owed = (fines.data ?? []).reduce((sum, f) => sum + f.owed, 0);
  const past = (loans.data ?? []).filter((l) => l.state !== 'active');

  return (
    <>
      <section className="fines-grid" style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="due-card">
          <span className="small">Outstanding balance</span>
          <b>{money(owed)}</b>
          <div className="meter"><div style={{ width: `${Math.min(100, (owed / 500) * 100)}%` }} /></div>
          <p className="small">
            {owed > 0 ? 'Borrowing is blocked while your unpaid fines are above the library limit. Pay at the desk.' : '✅ No unpaid fines.'}
          </p>
        </div>

        <div className="box">
          <h3>How a late fine is worked out</h3>
          <p className="muted small">Days late, less the grace days, times the rate for your member type, up to the cap.</p>
          {fines.data?.length === 0 && <p className="muted">🎉 No fines.</p>}
          {fines.data?.map((f) => (
            <div key={f.id} style={{ marginTop: 10 }}>
              <strong>{f.reason === 'lost' ? 'Lost book' : 'Late return'}: {money(f.amount)}</strong>
              <span className="muted small"> on {formatDate(f.createdAt)}</span>
              {f.breakdown ? (
                <div className="calc">
                  <span><b>{f.breakdown.daysLate}</b>days late</span>−
                  <span><b>{f.breakdown.graceDays}</b>grace days</span>×
                  <span><b>{money(f.breakdown.rate)}</b>per day</span>=
                  <span className="sum"><b>{money(f.amount)}</b>fine</span>
                </div>
              ) : (
                <ul>{f.lines.map((line, i) => <li key={i} className="small">{line.label}: {money(line.amount)}</li>)}</ul>
              )}
              <p className="small">
                Owed {money(f.owed)}. {f.status === 'paid' ? 'Paid.' : 'Unpaid.'}
                {f.waiver && ` Waiver ${f.waiver.state}${f.waiver.decisionNote ? `: ${f.waiver.decisionNote}` : ''}.`}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="box">
        <h3>Reading history</h3>
        <p className="muted small">{past.length} books read · {past.filter((l) => !isLate(l)).length} returned on time</p>
        {loans.data?.length === 0 && <p className="muted">You have not borrowed anything yet.</p>}
        <div className="past-grid" style={{ marginTop: 12 }}>
          {past.map((l, k) => (
            <div key={l.id} className="box past-card" style={{ animationDelay: `${k * 0.12}s`, marginTop: 0 }}>
              <div className="spinebar" style={{ '--c': PALETTE[k % PALETTE.length] }}>{l.titleName}</div>
              <div>
                <b>{l.titleName}</b>
                <p className="small muted">Borrowed {formatDate(l.issuedAt)}<br />Returned {l.returnedAt ? formatDate(l.returnedAt) : '-'}</p>
                <span className={`tag${isLate(l) ? ' late' : ''}`}>{isLate(l) ? `${lateDays(l)} days late` : '★ On time'}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function lateDays(loan) {
  if (!loan.returnedAt) return 0;
  return Math.max(0, Math.ceil((new Date(loan.returnedAt).getTime() - new Date(loan.dueAt).getTime()) / DAY));
}

function isLate(loan) {
  return lateDays(loan) > 0;
}
