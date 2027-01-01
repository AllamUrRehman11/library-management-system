'use client';

// Reservations page: /portal/member/reservations (own holds) and /portal/librarian/reservations (the desk).
// Other roles see a short message, because they do not use reservations.

import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import MyReservations from '@/components/reservations/MyReservations';
import ReservationDesk from '@/components/reservations/ReservationDesk';
import EmptyState from '@/components/ui/EmptyState';
import { PORTAL_TITLES } from '@/lib/config/navigation';

export default function ReservationsPage() {
  const { role } = useParams();

  if (role === 'member') {
    return (
      <PortalShell role="member" title="My reservations">
        <MyReservations />
      </PortalShell>
    );
  }

  if (role === 'librarian') {
    return (
      <PortalShell role="librarian" title="Reservation desk">
        <ReservationDesk />
      </PortalShell>
    );
  }

  return (
    <PortalShell role={role} title={PORTAL_TITLES[role] ?? 'Portal'}>
      <EmptyState title="Not part of this portal" text="Reservations are handled by members and librarians." />
    </PortalShell>
  );
}
