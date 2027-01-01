'use client';

// Suggest a book for purchase (FR-S8). The member follows the status of each suggestion here.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

const TONE = { suggested: 'queued', accepted: 'held', ordered: 'held', received: 'available', rejected: 'expired', merged: 'expired' };
const EMPTY = { title: '', author: '', isbn: '', reason: '' };

export default function SuggestBook() {
  const actor = authService.getSession();
  const [form, setForm] = useState(EMPTY);
  const list = useLoader(() => acquisitionService.listSuggestions(actor), ['acquisition:changed']);
  const { notice, run } = useNotice();

  return (
    <>
      <Section title="Suggest a book" hint="The acquisitions officer reviews every suggestion.">
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => acquisitionService.suggest({ actor, ...form }), 'Thanks. Your suggestion is with the acquisitions officer.', () => { setForm(EMPTY); list.reload(); }); }}>
          <Field label="Title" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
          <Field label="Author" value={form.author} onChange={(v) => setForm({ ...form, author: v })} required />
          <Field label="ISBN-13 (optional)" value={form.isbn} onChange={(v) => setForm({ ...form, isbn: v })} />
          <Field label="Why should we buy it?" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} />
          <button className="btn" type="submit">Send suggestion</button>
        </form>
        <NoticeBar notice={notice} />
      </Section>
      <Section title="My suggestions">
        {list.data?.length === 0 && <NoRows />}
        {list.data?.map((s) => (
          <div key={s.id} className="toolbar">
            <strong>{s.title}</strong>
            <Badge tone={TONE[s.state]}>{s.state}</Badge>
            {s.rejectReason && <span className="small">{s.rejectReason}</span>}
            <span className="muted small">{formatDate(s.createdAt)}</span>
          </div>
        ))}
      </Section>
    </>
  );
}

function Field({ label, value, onChange, ...rest }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
    </div>
  );
}
