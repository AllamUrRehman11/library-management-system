// Navigation and titles for each portal. Add a link here and it appears in that portal's sidebar.

export const PORTAL_TITLES = {
  admin: 'Admin Portal',
  librarian: 'Librarian Portal',
  member: 'Member Portal',
  acquisitions: 'Acquisitions Officer Portal',
};

export const NAV_BY_ROLE = {
  admin: [{ href: '/portal/admin', label: 'Overview', icon: '📊' }],
  librarian: [
    { href: '/portal/librarian', label: 'Overview', icon: '📊' },
    { href: '/portal/librarian/catalogue', label: 'Catalogue', icon: '📚' },
    { href: '/portal/librarian/reservations', label: 'Reservations', icon: '🔖' },
  ],
  member: [
    { href: '/portal/member', label: 'Overview', icon: '🏠' },
    { href: '/portal/member/catalogue', label: 'Browse books', icon: '📚' },
    { href: '/portal/member/reservations', label: 'My reservations', icon: '🔖' },
  ],
  acquisitions: [{ href: '/portal/acquisitions', label: 'Overview', icon: '🧾' }],
};
