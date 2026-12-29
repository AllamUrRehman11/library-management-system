'use client';

// RoleGuard: only renders its children for the role it is given.
// Anyone else is sent to their own portal, or to login when nobody is logged in.
// This protects the pages in the browser. Business rules are still enforced in the services.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authService, ROLE_HOME } from '@/lib/services/auth-service';

/**
 * @param {object}   props
 * @param {string}   props.allowedRole Role that may see this page, e.g. "admin".
 * @param {ReactNode} props.children    Page content, shown only when access is allowed.
 */
export default function RoleGuard({ allowedRole, children }) {
  const router = useRouter();
  // "checking" until we know the answer. This avoids a flash of protected content.
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    const session = authService.getSession();

    if (!session) {
      router.replace('/login');
      return;
    }

    if (session.role !== allowedRole) {
      router.replace(ROLE_HOME[session.role] ?? '/login');
      return;
    }

    setStatus('allowed');
  }, [allowedRole, router]);

  if (status !== 'allowed') {
    return <p className="status">Checking access...</p>;
  }

  return children;
}
