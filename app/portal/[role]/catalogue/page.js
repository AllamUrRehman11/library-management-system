'use client';

// Catalogue page: /portal/librarian/catalogue and /portal/member/catalogue.
// Other roles see a short message, because their portals do not use the catalogue yet.

import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import CatalogueView from '@/components/catalogue/CatalogueView';
import EmptyState from '@/components/ui/EmptyState';
import { PORTAL_TITLES } from '@/lib/config/navigation';

const CATALOGUE_ROLES = ['librarian', 'member'];

export default function CataloguePage() {
  const { role } = useParams();
  const portalTitle = PORTAL_TITLES[role];

  if (!portalTitle) {
    return <p className="status">This portal does not exist.</p>;
  }

  if (!CATALOGUE_ROLES.includes(role)) {
    return (
      <PortalShell role={role} title={portalTitle}>
        <EmptyState title="Not part of this portal" text="The catalogue is available to librarians and members." />
      </PortalShell>
    );
  }

  return (
    <PortalShell role={role} title="Catalogue">
      <CatalogueView role={role} />
    </PortalShell>
  );
}
