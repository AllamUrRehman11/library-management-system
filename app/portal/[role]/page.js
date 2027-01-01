'use client';

// Home page for each portal: /portal/admin, /portal/librarian, /portal/member, /portal/acquisitions.
// The member home is the shelf. The other portals show their numbers first.
// RoleGuard (inside PortalShell) makes sure only the matching role gets in.

import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import Overview from '@/components/portal/Overview';
import MemberHome from '@/components/portal/MemberHome';
import EmptyState from '@/components/ui/EmptyState';
import { PORTAL_TITLES } from '@/lib/config/navigation';

export default function PortalHomePage() {
  const { role } = useParams();
  const title = PORTAL_TITLES[role];

  if (!title) {
    return <p className="status">This portal does not exist.</p>;
  }

  if (role === 'member') {
    return (
      <PortalShell role={role} title="The library">
        <MemberHome />
      </PortalShell>
    );
  }

  return (
    <PortalShell role={role} title={title}>
      <Overview role={role} />
      {role === 'acquisitions' && (
        <EmptyState icon="🧾" title="Start with suggestions" text="Review new suggestions, then raise purchase orders from the Suggestions page." />
      )}
    </PortalShell>
  );
}
