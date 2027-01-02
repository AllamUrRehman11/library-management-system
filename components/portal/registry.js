// Which component shows for each /portal/<role>/<section> page. Keys are "role/section".
import Accounts from '@/components/portal/admin/Accounts';
import Rules from '@/components/portal/admin/Rules';
import Categories from '@/components/portal/admin/Categories';
import Waivers from '@/components/portal/admin/Waivers';
import OrderApprovals from '@/components/portal/admin/OrderApprovals';
import Announcements from '@/components/portal/admin/Announcements';
import Reports from '@/components/portal/admin/Reports';
import AuditLog from '@/components/portal/admin/AuditLog';
import ManageTitles from '@/components/portal/librarian/ManageTitles';
import Circulation from '@/components/portal/librarian/Circulation';
import FinesDesk from '@/components/portal/librarian/FinesDesk';
import MemberLookup from '@/components/portal/librarian/MemberLookup';
import EbooksDesk from '@/components/portal/librarian/EbooksDesk';
import MyLoans from '@/components/portal/member/MyLoans';
import HistoryFines from '@/components/portal/member/HistoryFines';
import Ebooks from '@/components/portal/member/Ebooks';
import Ratings from '@/components/portal/member/Ratings';
import SuggestBook from '@/components/portal/member/SuggestBook';
import Notices from '@/components/portal/member/Notices';
import Profile from '@/components/portal/member/Profile';
import Suggestions from '@/components/portal/acq/Suggestions';
import Orders from '@/components/portal/acq/Orders';
import VendorsSpending from '@/components/portal/acq/VendorsSpending';

export const SECTION_COMPONENTS = {
  'admin/accounts': Accounts,
  'admin/rules': Rules,
  'admin/categories': Categories,
  'admin/waivers': Waivers,
  'admin/orders': OrderApprovals,
  'admin/announcements': Announcements,
  'admin/reports': Reports,
  'admin/audit': AuditLog,
  'librarian/titles': ManageTitles,
  'librarian/circulation': Circulation,
  'librarian/fines': FinesDesk,
  'librarian/members': MemberLookup,
  'librarian/ebooks': EbooksDesk,
  'member/loans': MyLoans,
  'member/history': HistoryFines,
  'member/ebooks': Ebooks,
  'member/ratings': Ratings,
  'member/suggest': SuggestBook,
  'member/notices': Notices,
  'member/profile': Profile,
  'acquisitions/suggestions': Suggestions,
  'acquisitions/orders': Orders,
  'acquisitions/vendors': VendorsSpending,
};
