'use client';

// One dynamic route for all four portals: /portal/admin, /portal/librarian,
// /portal/member and /portal/acquisitions. RoleGuard makes sure only the matching role gets in.
// Day 1 shows a placeholder. Real features for each portal are added on later days.

import { useParams, useRouter } from 'next/navigation';
import RoleGuard from '@/lib/guards/RoleGuard';
import { authService } from '@/lib/services/auth-service';

const PORTAL_TITLES = {
  admin: 'Admin Portal',
  librarian: 'Librarian Portal',
  member: 'Member Portal',
  acquisitions: 'Acquisitions Officer Portal',
};

export default function PortalPage() {
  const router = useRouter();
  const { role } = useParams();
  const title = PORTAL_TITLES[role];

  if (!title) {
    return <p className="status">This portal does not exist.</p>;
  }

  function handleLogout() {
    authService.logout();
    router.push('/login');
  }

  return (
    <RoleGuard allowedRole={role}>
      <header className="portal-header">
        <h1>{title}</h1>
        <button className="btn btn-secondary" type="button" onClick={handleLogout}>
          Log out
        </button>
      </header>

      <main className="portal-main">
        <p className="muted">
          Day 1 placeholder. The features for this portal are added on Days 2 to 5.
        </p>
      </main>
    </RoleGuard>
  );
}
