'use client';

// Overview for each portal: headline numbers and the things that need attention.
import { catalogService } from '@/lib/services/catalog-service';
import { reservationService } from '@/lib/services/reservation-service';
import { circulationService } from '@/lib/services/circulation-service';
import { reportsService } from '@/lib/services/reports-service';
import { announcementService } from '@/lib/services/announcement-service';
import { recommendationService } from '@/lib/services/recommendation-service';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { fineService } from '@/lib/services/fine-service';
import Link from 'next/link';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import StatCard from '@/components/ui/StatCard';
import DemoClockPanel from '@/components/admin/DemoClockPanel';
import { Section, NoRows } from '@/components/portal/ui';
import { formatDate, money } from '@/lib/utils/format';

const LIVE = ['loan:changed', 'reservation:changed', 'clock:changed', 'fine:changed', 'order:changed'];

export default function Overview({ role }) {
  const actor = authService.getSession();
  const stats = useLoader(() => loadStats(role, actor), LIVE);
  const notices = useLoader(() => announcementService.listActive(actor), LIVE);
  const recommended = useLoader(() => (role === 'member' ? recommendationService.forMember(actor) : Promise.resolve([])), LIVE);
  const popular = useLoader(() => (role === 'member' ? recommendationService.popular(actor) : Promise.resolve([])), LIVE);
  const desk = useLoader(() => (role === 'librarian' ? loadDesk(actor) : Promise.resolve(null)), LIVE);

  return (
    <>
      <section className="welcome">
        <h2>Welcome back{actor?.fullName ? `, ${actor.fullName}` : ''}</h2>
        {role !== 'librarian' && <p className="muted">Here is what matters in your portal right now.</p>}
      </section>
      {stats.error && <p className="error">{stats.error}</p>}
      {stats.data && (
        <div className="stats-grid">
          {stats.data.map((item, index) => (
            <StatCard key={item.label} label={item.label} value={item.value} hint={item.hint} delay={index * 60} />
          ))}
        </div>
      )}

      {role === 'member' && notices.data?.length > 0 && (
        <Section title="Library notices">
          {notices.data.map((n) => <p key={n.id}>{n.text} <span className="muted small">until {formatDate(n.until)}</span></p>)}
        </Section>
      )}
      {role === 'member' && (
        <div className="two-col">
          <Section title="Recommended for you" hint="Books that members with your reading also borrowed.">
            {recommended.data?.length === 0 && <NoRows text="Borrow a few books and we will suggest more." />}
            {recommended.data?.map((t) => <p key={t.id} className="small">{t.title}, {t.author}</p>)}
          </Section>
          <Section title="Most borrowed">
            {popular.data?.length === 0 && <NoRows />}
            {popular.data?.map((t) => <p key={t.id} className="small">{t.title}, {t.author}</p>)}
          </Section>
        </div>
      )}

      {role === 'librarian' && (
        <>
          <div className="quick-actions">
            <Link href="/portal/librarian/circulation" className="btn btn-small">Circulation desk</Link>
            <Link href="/portal/librarian/members" className="btn-secondary btn-small">Members and holds</Link>
            <Link href="/portal/librarian/reservations" className="btn-secondary btn-small">Reservations</Link>
            <Link href="/portal/librarian/fines" className="btn-secondary btn-small">Fines and waivers</Link>
            <Link href="/portal/librarian/titles" className="btn-secondary btn-small">Manage titles</Link>
          </div>
          {desk.error && <p className="error">{desk.error}</p>}
          <div className="two-col">
            <Section title="Overdue books" hint="Most days late first.">
              {desk.data?.overdue.length === 0 && <NoRows text="Nothing is overdue." />}
              {desk.data?.overdue.map((l) => (
                <p key={l.id} className="small">
                  <b>{l.memberName}</b> · {l.titleName} · {l.daysOverdue} day(s) late
                </p>
              ))}
            </Section>
            <Section title="Pending waivers" hint="Waiting for the admin to decide.">
              {desk.data?.waivers.length === 0 && <NoRows text="No waiver requests waiting." />}
              {desk.data?.waivers.map((w) => (
                <p key={w.id} className="small">
                  {w.titleName || 'Fine'} · owed {money(w.fineOwed)} · {w.reason}
                </p>
              ))}
            </Section>
          </div>
          <Section title="Holds that expired" hint="Pass the copy on from the Members and holds page.">
            {desk.data?.expired.length === 0 && <NoRows text="No expired holds." />}
            {desk.data?.expired.map((h) => (
              <p key={h.id} className="small">
                {h.titleName} · held for {h.memberName} (expired {formatDate(h.holdUntil)})
              </p>
            ))}
          </Section>
        </>
      )}

      {role === 'admin' && <DemoClockPanel />}
    </>
  );
}

/** Librarian desk: what needs attention right now. */
async function loadDesk(actor) {
  const [loans, waivers, holds] = await Promise.all([
    circulationService.listLoans(actor, { activeOnly: true }),
    fineService.listWaivers(actor),
    reservationService.listActive(),
  ]);
  return {
    overdue: loans.filter((l) => l.overdue).sort((a, b) => b.daysOverdue - a.daysOverdue).slice(0, 8),
    waivers: waivers.filter((w) => w.state === 'pending').slice(0, 8),
    expired: holds.filter((h) => h.state === 'expired').slice(0, 8),
  };
}

/** The numbers shown at the top of each portal. */
async function loadStats(role, actor) {
  if (role === 'admin') {
    const d = await reportsService.adminDashboard(actor);
    return [
      { label: 'Titles', value: d.titles, hint: `${d.copies} copies` },
      { label: 'Issued', value: d.issued, hint: `${d.overdue} overdue` },
      { label: 'Reserved', value: d.reserved, hint: 'holds and queue entries' },
      { label: 'Fees collected', value: money(d.feesCollected), hint: 'all payments' },
      { label: 'Pending acquisitions', value: d.pendingAcquisitions, hint: 'suggestions and approvals' },
    ];
  }
  if (role === 'librarian') {
    const [summary, open, loans] = await Promise.all([
      catalogService.getSummary(),
      reservationService.countOpen(),
      circulationService.listLoans(actor, { activeOnly: true }),
    ]);
    return [
      { label: 'Titles', value: summary.titles, hint: `${summary.copies} copies` },
      { label: 'On shelf', value: summary.available, hint: `${summary.onLoan} on loan` },
      { label: 'Overdue', value: loans.filter((l) => l.overdue).length, hint: 'active loans past due' },
      { label: 'Open reservations', value: open, hint: 'holds and queue entries' },
    ];
  }
  if (role === 'member') {
    const s = await reportsService.memberSummary(actor);
    return [
      { label: 'Books I have', value: s.activeLoans, hint: 'on loan now' },
      { label: 'I owe', value: money(s.owed), hint: 'unpaid fines' },
      { label: 'My reservations', value: s.openReservations, hint: 'queued or held' },
    ];
  }
  const orders = await acquisitionService.listOrders(actor);
  const suggestions = await acquisitionService.listSuggestions(actor);
  return [
    { label: 'New suggestions', value: suggestions.filter((s) => s.state === 'suggested').length, hint: 'waiting for review' },
    { label: 'Open orders', value: orders.filter((o) => o.state === 'ordered').length, hint: 'placed with vendors' },
    { label: 'Late orders', value: orders.filter((o) => o.late).length, hint: 'past the expected date' },
  ];
}

