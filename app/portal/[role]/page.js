'use client';

// Dashboard for each portal: /portal/admin, /portal/librarian, /portal/member, /portal/acquisitions.
// RoleGuard (inside PortalShell) makes sure only the matching role gets in.

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import StatCard from '@/components/ui/StatCard';
import EmptyState from '@/components/ui/EmptyState';
import DemoClockPanel from '@/components/admin/DemoClockPanel';
import { catalogService } from '@/lib/services/catalog-service';
import { reservationService } from '@/lib/services/reservation-service';
import { eventBus } from '@/lib/events/event-bus';
import { PORTAL_TITLES } from '@/lib/config/navigation';

export default function PortalHomePage() {
  const { role } = useParams();
  const title = PORTAL_TITLES[role];
  const [summary, setSummary] = useState(null);
  const [openHolds, setOpenHolds] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    function load() {
      Promise.all([catalogService.getSummary(), reservationService.countOpen()])
        .then(([data, open]) => {
          if (!active) return;
          setSummary(data);
          setOpenHolds(open);
        })
        .catch((err) => {
          if (active) setError(err.message);
        });
    }

    load();
    // Reload the numbers whenever a reservation or the demo date changes.
    const offReservations = eventBus.subscribe('reservation:changed', load);
    const offClock = eventBus.subscribe('clock:changed', load);

    return () => {
      active = false;
      offReservations();
      offClock();
    };
  }, []);

  if (!title) {
    return <p className="status">This portal does not exist.</p>;
  }

  return (
    <PortalShell role={role} title={title}>
      <section className="welcome">
        <h2>Welcome back</h2>
        <p className="muted">Here is a quick look at the library right now.</p>
      </section>

      {error && <p className="error">{error}</p>}

      {!summary && !error && (
        <div className="stats-grid">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="skeleton" />
          ))}
        </div>
      )}

      {summary && (
        <div className="stats-grid">
          <StatCard label="Titles" value={summary.titles} hint="in the catalogue" delay={0} />
          <StatCard label="Copies" value={summary.copies} hint={`${summary.available} on the shelf`} delay={80} />
          <StatCard label="On loan" value={summary.onLoan} hint={`${summary.held} held for pickup`} delay={160} />
          <StatCard label="Open reservations" value={openHolds ?? '...'} hint="holds and queue entries" delay={240} />
        </div>
      )}

      {role === 'admin' && <DemoClockPanel />}

      {role === 'acquisitions' && (
        <EmptyState
          icon="🧾"
          title="Purchasing arrives on Day 4"
          text="Suggestions and purchase orders are built in a later step."
        />
      )}
    </PortalShell>
  );
}
