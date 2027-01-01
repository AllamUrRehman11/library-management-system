// Which component shows for each /portal/<role>/<section> page. Keys are "role/section".
import MyLoans from '@/components/portal/member/MyLoans';
import HistoryFines from '@/components/portal/member/HistoryFines';
import Ebooks from '@/components/portal/member/Ebooks';
import Ratings from '@/components/portal/member/Ratings';
import SuggestBook from '@/components/portal/member/SuggestBook';
import Notices from '@/components/portal/member/Notices';
import Profile from '@/components/portal/member/Profile';

export const SECTION_COMPONENTS = {
  'member/loans': MyLoans,
  'member/history': HistoryFines,
  'member/ebooks': Ebooks,
  'member/ratings': Ratings,
  'member/suggest': SuggestBook,
  'member/notices': Notices,
  'member/profile': Profile,
};
