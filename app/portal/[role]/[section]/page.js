'use client';

// Any portal page that is not the overview, catalogue or reservations: /portal/<role>/<section>.
// The section looks up its component in components/portal/registry.js and its title in the sidebar config.

import { useParams } from 'next/navigation';
import PortalShell from '@/components/layout/PortalShell';
import EmptyState from '@/components/ui/EmptyState';
import { SECTION_COMPONENTS } from '@/components/portal/registry';
import { NAV_BY_ROLE } from '@/lib/config/sections';

export default function SectionPage() {
  const { role, section } = useParams();
  const Component = SECTION_COMPONENTS[`${role}/${section}`];
  const item = (NAV_BY_ROLE[role] ?? []).find((entry) => entry.slug === section);

  if (!Component || !item) {
    return (
      <PortalShell role={role} title="Page not found">
        <EmptyState title="This page does not exist" text="Use the sidebar to find what you need." />
      </PortalShell>
    );
  }

  return (
    <PortalShell role={role} title={item.label} showTitle={!item.bare}>
      <Component />
    </PortalShell>
  );
}
