// Which component shows for each /portal/<role>/<section> page. Keys are "role/section".
import ManageTitles from '@/components/portal/librarian/ManageTitles';
import Circulation from '@/components/portal/librarian/Circulation';
import FinesDesk from '@/components/portal/librarian/FinesDesk';
import MemberLookup from '@/components/portal/librarian/MemberLookup';
import EbooksDesk from '@/components/portal/librarian/EbooksDesk';
import Suggestions from '@/components/portal/acq/Suggestions';
import Orders from '@/components/portal/acq/Orders';
import VendorsSpending from '@/components/portal/acq/VendorsSpending';

export const SECTION_COMPONENTS = {
  'librarian/titles': ManageTitles,
  'librarian/circulation': Circulation,
  'librarian/fines': FinesDesk,
  'librarian/members': MemberLookup,
  'librarian/ebooks': EbooksDesk,
  'acquisitions/suggestions': Suggestions,
  'acquisitions/orders': Orders,
  'acquisitions/vendors': VendorsSpending,
};
