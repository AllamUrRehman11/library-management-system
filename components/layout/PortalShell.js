'use client';

// PortalShell: the shared frame for every portal.
// A top bar holds the brand, the portal's pages as pills, the demo date, notifications and the user.
// RoleGuard wraps everything, so the frame is shown only to the right role.
// The member portal uses the parchment theme. The staff portals use midnight and gold.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import RoleGuard from '@/lib/guards/RoleGuard';
import { authService } from '@/lib/services/auth-service';
import { NAV_BY_ROLE } from '@/lib/config/navigation';
import ClockBadge from '@/components/ui/ClockBadge';
import NotificationBell from '@/components/ui/NotificationBell';

/**
 * @param {object}    props
 * @param {string}    props.role       Role that may see this portal, e.g. "librarian".
 * @param {string}    props.title      Heading shown on the page.
 * @param {boolean}   props.showTitle  Set false when the page draws its own header (the circulation desk).
 * @param {ReactNode} props.children   Page content.
 */
export default function PortalShell({ role, title, showTitle = true, children }) {
  return (
    <RoleGuard allowedRole={role}>
      <ShellFrame role={role} title={title} showTitle={showTitle}>
        {children}
      </ShellFrame>
    </RoleGuard>
  );
}

function ShellFrame({ role, title, showTitle, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState(null);

  // The session lives in localStorage, so read it after mount to avoid a server/client mismatch.
  useEffect(() => {
    setSession(authService.getSession());
  }, []);

  const items = NAV_BY_ROLE[role] ?? [];
  const initials = (session?.fullName ?? 'User')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const theme = role === 'member' ? 'theme-parchment' : '';

  function handleLogout() {
    authService.logout();
    router.replace('/login');
  }

  return (
    <div className={`app-shell ${theme}`}>
      <header className="topbar-wrap">
        <div className="topbar-inner">
          <div className="topbar-row">
            <div className="brand">
              <Link href="/login" className="brand-name" style={{ textDecoration: 'none' }}>The Modern Archive</Link>
              <span className="brand-sub">{PORTAL_LABEL[role]}</span>
            </div>

            <div className="user-chip">
              <ClockBadge />
              <NotificationBell userId={session?.userId} />
              <span className="avatar" aria-hidden="true">{initials}</span>
              <button className="btn btn-secondary btn-small" type="button" onClick={handleLogout}>
                Log out
              </button>
            </div>
          </div>

          <nav aria-label="Portal navigation" className="topbar-nav">
            <ul className="nav-list">
              {items.map((item) => {
                const href = item.slug ? `/portal/${role}/${item.slug}` : `/portal/${role}`;
                const active = pathname === href;
                return (
                  <li key={href}>
                    <Link href={href} className={`nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <div className="content">
        {showTitle && <h1>{title}</h1>}
        <main className="page">{children}</main>
      </div>
    </div>
  );
}

const PORTAL_LABEL = {
  admin: 'Admin Portal',
  librarian: 'Librarian Portal',
  member: 'Member Portal',
  acquisitions: 'Acquisitions Officer Portal',
};
