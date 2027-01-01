'use client';

// Library page: /portal/librarian/catalogue and /portal/member/catalogue. Both show the shelf.
import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import CatalogueView from '@/components/catalogue/CatalogueView';
import EmptyState from '@/components/ui/EmptyState';
import { PORTAL_TITLES } from '@/lib/config/navigation';

const CATALOGUE_ROLES = ['librarian', 'member'];

export default function CataloguePage() {
  const { role } = useParams();
  const portalTitle = PORTAL_TITLES[role];

  if (!portalTitle) return <p className="status">This portal does not exist.</p>;

  if (!CATALOGUE_ROLES.includes(role)) {
    return (
      <PortalShell role={role} title={portalTitle}>
        <EmptyState title="Not part of this portal" text="The library shelf is for librarians and members." />
      </PortalShell>
    );
  }

  return (
    <PortalShell role={role} title="The library">
      <CatalogueView role={role} />
    </PortalShell>
  );
}
