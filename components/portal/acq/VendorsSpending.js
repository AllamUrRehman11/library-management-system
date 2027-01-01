'use client';

// Vendors and spending (FR-Q6): manage vendors, and see spending by vendor and by month.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows } from '@/components/portal/ui';
import { money, formatMonth } from '@/lib/utils/format';

export default function VendorsSpending() {
  const actor = authService.getSession();
  const vendors = useLoader(() => acquisitionService.listVendors(actor));
  const spend = useLoader(() => acquisitionService.spending(actor), ['order:changed']);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const { notice, run } = useNotice();

  return (
    <>
      <Section title="Vendors">
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); run(() => acquisitionService.saveVendor({ actor, name, contact }), 'Vendor saved.', () => { setName(''); setContact(''); vendors.reload(); }); }}>
          <input className="input" placeholder="Vendor name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="input" placeholder="Contact" value={contact} onChange={(e) => setContact(e.target.value)} />
          <button className="btn" type="submit">Add vendor</button>
        </form>
        <NoticeBar notice={notice} />
        {vendors.data?.map((v) => <p key={v.id} className="small">{v.name}: {v.contact || 'no contact'}</p>)}
      </Section>
      <Section title="Spending by vendor">
        {spend.data?.byVendor.length === 0 && <NoRows />}
        {spend.data?.byVendor.map((row) => <p key={row.vendor} className="small">{row.vendor}: {money(row.total)}</p>)}
      </Section>
      <Section title="Spending by month">
        {spend.data?.byMonth.length === 0 && <NoRows />}
        {spend.data?.byMonth.map((row) => <p key={row.month} className="small">{formatMonth(row.month)}: {money(row.total)}</p>)}
      </Section>
    </>
  );
}
