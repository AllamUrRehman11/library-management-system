'use client';

// My books (FR-S5): current loans as cards with a ring for days left, renewal when the rules allow it,
// and the reservations I am waiting on below.
import { circulationService } from '@/lib/services/circulation-service';
import { clockService } from '@/lib/services/clock-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import MyReservations from '@/components/reservations/MyReservations';
import { formatDate } from '@/lib/utils/format';

const LOAN_EVENTS = ['loan:changed', 'reservation:changed', 'clock:changed'];
const DAY = 24 * 60 * 60 * 1000;

export default function MyLoans() {
  const actor = authService.getSession();
  const loans = useLoader(() => circulationService.listLoans(actor, { activeOnly: true }), LOAN_EVENTS);
  const { notice, run } = useNotice();
  const now = clockService.now().getTime();

  return (
    <>
      <section className="box">
        <h3>Books I have now</h3>
        <p className="muted small">You get a reminder two days before a due date. Renew here if the rules allow it.</p>
        <NoticeBar notice={notice} />
        {loans.error && <p className="error">{loans.error}</p>}
        {loans.data?.length === 0 && <p className="muted">You have no books on loan.</p>}

        <div className="loan-grid" style={{ marginTop: 12 }}>
          {loans.data?.map((l, n) => {
            const daysLeft = Math.ceil((new Date(l.dueAt).getTime() - now) / DAY);
            const late = daysLeft < 0;
            const percent = late ? 100 : Math.max(5, Math.min(100, ((14 - daysLeft) / 14) * 100));
            const renewBlocked = l.overdue ? 'This loan is overdue. Return it first.' : l.renewalsLeft === 0 ? 'Renewal limit reached.' : '';
            return (
              <div key={l.id} className="box loan-card" style={{ animationDelay: `${n * 0.12}s`, '--c': '#6b2737' }}>
                <div className="mini" style={{ '--c': coverFor(l.titleId) }}>{l.titleName}</div>
                <div className="ring" style={{ '--p': percent, '--k': late ? '#d0564c' : 'var(--gold)' }}>
                  <span><b>{Math.abs(daysLeft)}</b>{late ? 'days late' : 'days left'}</span>
                </div>
                <p className="small">Due {formatDate(l.dueAt)}</p>
                <p className="muted small">Renewals left: {l.renewalsLeft}</p>
                <button
                  type="button"
                  className="btn-secondary btn-small"
                  disabled={!!renewBlocked}
                  title={renewBlocked}
                  onClick={() => run(() => circulationService.renew({ actor, loanId: l.id }), 'Renewed. Your new due date is set.', () => loans.reload())}
                >
                  Request renewal
                </button>
                {renewBlocked && <p className="muted small">{renewBlocked}</p>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="box">
        <h3>Reserved for you later</h3>
        <MyReservations />
      </section>
    </>
  );
}

/** A stable cover colour for each title, so a book keeps its colour everywhere. */
function coverFor(titleId) {
  const palette = ['#6b2737', '#1f4d45', '#2b3a67', '#7a5420', '#4a2f55', '#245066'];
  const sum = String(titleId ?? '').split('').reduce((total, ch) => total + ch.charCodeAt(0), 0);
  return palette[sum % palette.length];
}
