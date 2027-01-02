// Pages inside each portal, in menu order. The route /portal/<role>/<slug> shows the matching component.
// The slug '' is the portal's home page.

export const NAV_BY_ROLE = {
  admin: [
    { slug: '', label: 'Overview' },
    { slug: 'accounts', label: 'Accounts' },
    { slug: 'rules', label: 'Rules and member types' },
    { slug: 'categories', label: 'Categories' },
    { slug: 'waivers', label: 'Fine waivers' },
    { slug: 'orders', label: 'Purchase approvals' },
    { slug: 'announcements', label: 'Announcements' },
    { slug: 'reports', label: 'Reports' },
    { slug: 'audit', label: 'Audit log' },
  ],
  librarian: [
    { slug: '', label: 'Overview' },
    { slug: 'catalogue', label: 'Library' },
    { slug: 'titles', label: 'Manage titles' },
    { slug: 'circulation', label: 'Circulation desk', bare: true },
    { slug: 'reservations', label: 'Reservations' },
    { slug: 'members', label: 'Members and holds', bare: true },
    { slug: 'fines', label: 'Fines and waivers' },
    { slug: 'ebooks', label: 'E-books' },
  ],
  member: [
    { slug: '', label: 'Library' },
    { slug: 'loans', label: 'My books' },
    { slug: 'reservations', label: 'My reservations' },
    { slug: 'history', label: 'History and fines' },
    { slug: 'notices', label: 'Notices' },
    { slug: 'ebooks', label: 'E-books' },
    { slug: 'ratings', label: 'Ratings' },
    { slug: 'suggest', label: 'Suggest a book' },
    { slug: 'profile', label: 'Profile' },
  ],
  acquisitions: [
    { slug: '', label: 'Overview' },
    { slug: 'suggestions', label: 'Suggestions' },
    { slug: 'orders', label: 'Purchase orders' },
    { slug: 'vendors', label: 'Vendors and spending' },
  ],
};
