'use client';

// Rules and member types (FR-A3, FR-A4). Every change is written to the audit log.
import { useState } from 'react';
import { rulesService } from '@/lib/services/rules-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Field, Section } from '@/components/portal/ui';

const LIBRARY_FIELDS = [
  ['graceDays', 'Grace days before a fine starts'],
  ['maxFineCap', 'Maximum fine (PKR)'],
  ['lostProcessingFee', 'Lost-book processing fee (PKR)'],
  ['reservationHoldDays', 'Reservation hold (days)'],
  ['unpaidFineThreshold', 'Unpaid fines that block issue (PKR)'],
  ['waiverApprovalAmount', 'Waiver amount that needs a second look (PKR)'],
  ['dueSoonDays', 'Due-soon reminder (days before)'],
  ['purchaseApprovalAmount', 'Purchase order that needs admin approval (PKR)'],
  ['ebookAccessDays', 'E-book access (days)'],
  ['ebookReaderLimit', 'Readers at once per e-book'],
];
const TYPE_FIELDS = [
  ['borrowLimit', 'Borrow limit'],
  ['loanDays', 'Loan period (days)'],
  ['renewalLimit', 'Renewal limit'],
  ['finePerDay', 'Fine per day (PKR)'],
];

export default function Rules() {
  const actor = authService.getSession();
  const rules = useLoader(() => rulesService.getRules(actor));
  const [library, setLibrary] = useState(null);
  const [types, setTypes] = useState(null);
  const [newType, setNewType] = useState('');
  const { notice, run } = useNotice();

  const lib = library ?? rules.data?.library ?? {};
  const memberTypes = types ?? rules.data?.memberTypes ?? [];

  return (
    <>
      <NoticeBar notice={notice} />
      <Section title="Member types" hint="Each type has its own borrowing limit, loan period, renewal limit and fine rate.">
        <div className="form-grid">
          {memberTypes.map((type, index) => (
            <div key={type.id} className="card-form">
              <Field label="Name"><input className="input" value={type.label} onChange={(e) => setTypes(update(memberTypes, index, { label: e.target.value }))} /></Field>
              {TYPE_FIELDS.map(([key, label]) => (
                <Field key={key} label={label}>
                  <input className="input" type="number" min="0" value={type[key]} onChange={(e) => setTypes(update(memberTypes, index, { [key]: e.target.value }))} />
                </Field>
              ))}
              <button className="btn btn-small" onClick={() => run(() => rulesService.updateMemberType(actor, type.id, type), 'Member type saved.', () => { setTypes(null); rules.reload(); })}>
                Save {type.label}
              </button>
            </div>
          ))}
        </div>
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); run(() => rulesService.addMemberType(actor, { label: newType }), 'Member type added.', () => { setNewType(''); setTypes(null); rules.reload(); }); }}>
          <input className="input" placeholder="New member type, e.g. Staff" value={newType} onChange={(e) => setNewType(e.target.value)} />
          <button className="btn btn-secondary" type="submit">Add member type</button>
        </form>
      </Section>

      <Section title="Library rules" hint="These apply to every member type.">
        <div className="form-grid">
          {LIBRARY_FIELDS.map(([key, label]) => (
            <Field key={key} label={label}>
              <input className="input" type="number" min="0" value={lib[key] ?? ''} onChange={(e) => setLibrary({ ...lib, [key]: e.target.value })} />
            </Field>
          ))}
        </div>
        <button className="btn" onClick={() => run(() => rulesService.updateLibrary(actor, lib), 'Library rules saved.', () => { setLibrary(null); rules.reload(); })}>
          Save library rules
        </button>
      </Section>
    </>
  );
}

function update(list, index, patch) {
  return list.map((item, i) => (i === index ? { ...item, ...patch } : item));
}
