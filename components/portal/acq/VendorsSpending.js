'use client';

// Vendors and spending (FR-Q6): manage vendors, and see spending by vendor and by month.
// Vendors sit on the left with the add form above them. Spending is drawn as bars on the right.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Field } from '@/components/portal/ui';
import { money, formatMonth } from '@/lib/utils/format';

export default function VendorsSpending() {
  const actor = authService.getSession();
  const vendors = useLoader(() => acquisitionService.listVendors(actor));
  const spend = useLoader(() => acquisitionService.spending(actor), ['order:changed']);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const { notice, run } = useNotice();

  const byVendor = spend.data?.byVendor ?? [];
  const byMonth = spend.data?.byMonth ?? [];
  const maxVendor = Math.max(1, ...byVendor.map((r) => r.total));
  const maxMonth = Math.max(1, ...byMonth.map((r) => r.total));

  return (
    <div className="two-col vendors-layout">
      <div>
        <Section title="Vendors">
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => acquisitionService.saveVendor({ actor, name, contact }), 'Vendor saved.', () => {
                setName('');
                setContact('');
                vendors.reload();
              });
            }}
          >
            <Field label="Vendor name" wide><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field label="Contact" wide><input className="input" value={contact} onChange={(e) => setContact(e.target.value)} /></Field>
            <button className="btn" type="submit">Add vendor</button>
          </form>
          <NoticeBar notice={notice} />
          <div className="vendor-list">
            {vendors.data?.length === 0 && <NoRows text="No vendors yet." />}
            {vendors.data?.map((v, i) => (
              <div key={v.id} className="vendor-card" style={{ animationDelay: `${i * 0.07}s` }}>
                <b>{v.name}</b>
                <span className="muted small">{v.contact || 'No contact saved'}</span>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div>
        <Section title="Spending by vendor">
          {byVendor.length === 0 && <NoRows />}
          {byVendor.map((row, i) => (
            <div key={row.vendor} className="bar-row" style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="bar-label"><span>{row.vendor}</span><b>{money(row.total)}</b></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${(row.total / maxVendor) * 100}%` }} /></div>
            </div>
          ))}
        </Section>
        <Section title="Spending by month">
          {byMonth.length === 0 && <NoRows />}
          {byMonth.map((row, i) => (
            <div key={row.month} className="bar-row" style={{ animationDelay: `${i * 0.08}s` }}>
              <div className="bar-label"><span>{formatMonth(row.month)}</span><b>{money(row.total)}</b></div>
              <div className="bar-track"><div className="bar-fill" style={{ width: `${(row.total / maxMonth) * 100}%` }} /></div>
            </div>
          ))}
        </Section>
      </div>
    </div>
  );
}
