// Which component shows for each /portal/<role>/<section> page. Keys are "role/section".
import Accounts from '@/components/portal/admin/Accounts';
import Rules from '@/components/portal/admin/Rules';
import Categories from '@/components/portal/admin/Categories';
import Waivers from '@/components/portal/admin/Waivers';
import OrderApprovals from '@/components/portal/admin/OrderApprovals';
import Announcements from '@/components/portal/admin/Announcements';
import Reports from '@/components/portal/admin/Reports';
import AuditLog from '@/components/portal/admin/AuditLog';

export const SECTION_COMPONENTS = {
  'admin/accounts': Accounts,
  'admin/rules': Rules,
  'admin/categories': Categories,
  'admin/waivers': Waivers,
  'admin/orders': OrderApprovals,
  'admin/announcements': Announcements,
  'admin/reports': Reports,
  'admin/audit': AuditLog,
};
