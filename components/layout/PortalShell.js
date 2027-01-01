'use client';

// PortalShell: the shared layout for every portal.
// It draws the sidebar (links depend on the role), the top bar (demo date, notifications, user) and the page area.
// RoleGuard wraps everything, so the shell is shown only to the right role.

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
 * @param {string}    props.role      Role that may see this portal, e.g. "librarian".
 * @param {string}    props.title     Heading shown in the top bar.
 * @param {ReactNode} props.children  Page content.
 */
export default function PortalShell({ role, title, children }) {
  return (
    <RoleGuard allowedRole={role}>
      <ShellFrame role={role} title={title}>
        {children}
      </ShellFrame>
    </RoleGuard>
  );
}

function ShellFrame({ role, title, children }) {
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

  function handleLogout() {
    authService.logout();
    router.replace('/login');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">LM</span>
          <span>Library</span>
        </div>

        <nav aria-label="Portal navigation">
          <ul className="nav-list">
            {items.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link href={item.href} className={`nav-link${active ? ' active' : ''}`}>
                    <span aria-hidden="true">{item.icon}</span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">Signed in as {session?.fullName ?? '...'}</div>
      </aside>

      <div className="content">
        <header className="topbar">
          <h1>{title}</h1>
          <div className="user-chip">
            <ClockBadge />
            <NotificationBell userId={session?.userId} />
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <button className="btn btn-secondary" type="button" onClick={handleLogout}>
              Log out
            </button>
          </div>
        </header>

        <main className="page">{children}</main>
      </div>
    </div>
  );
}
