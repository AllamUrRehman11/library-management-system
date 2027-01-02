'use client';

// Suggest a book for purchase (FR-S8). The member follows each suggestion through the acquisition steps here.
import { useState } from 'react';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Field, Badge } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

const STEPS = ['Suggested', 'Accepted', 'Ordered', 'Received'];
const STEP_INDEX = { suggested: 0, accepted: 1, ordered: 2, received: 3 };
const TONE = { suggested: 'queued', accepted: 'held', ordered: 'held', received: 'available', rejected: 'expired', merged: 'expired' };
const EMPTY = { title: '', author: '', isbn: '', reason: '' };

export default function SuggestBook() {
  const actor = authService.getSession();
  const [form, setForm] = useState(EMPTY);
  const list = useLoader(() => acquisitionService.listSuggestions(actor), ['acquisition:changed']);
  const { notice, run } = useNotice();

  return (
    <div className="mp-grid">
      <section className="mp-card">
        <h3>Suggest a book</h3>
        <p className="mp-sub">Tell us about a book you would like in the library. The acquisitions officer reviews every suggestion.</p>

        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => acquisitionService.suggest({ actor, ...form }), 'Thanks. Your suggestion is with the acquisitions officer.', () => {
              setForm(EMPTY);
              list.reload();
            });
          }}
        >
          <Field label="Book title" wide>
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </Field>
          <Field label="Author" wide>
            <input className="input" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required />
          </Field>
          <Field label="ISBN-13 (optional)">
            <input className="input" inputMode="numeric" placeholder="978..." value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} />
          </Field>
          <Field label="Why should we buy it?" wide>
            <textarea className="input" rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          <div className="mp-actions">
            <button className="btn" type="submit">Send suggestion</button>
          </div>
        </form>
        <NoticeBar notice={notice} />
      </section>

      <section className="mp-card">
        <h3>My suggestions</h3>
        <p className="mp-sub">Follow each book from suggestion to the shelf.</p>

        {list.data?.length === 0 && (
          <div className="mp-empty">
            <span className="mp-empty-icon">💡</span>
            <h4>No suggestions yet</h4>
            <p>Send your first one using the form.</p>
          </div>
        )}

        <div className="mp-sugg-list">
          {list.data?.map((s) => {
            const index = STEP_INDEX[s.state];
            const closed = s.state === 'rejected' || s.state === 'merged';
            return (
              <article key={s.id} className="mp-sugg">
                <div className="mp-sugg-head">
                  <div>
                    <h4>{s.title}</h4>
                    <span className="muted small">{s.author ? `${s.author} · ` : ''}{formatDate(s.createdAt)}</span>
                  </div>
                  <Badge tone={TONE[s.state]}>{s.state}</Badge>
                </div>

                {!closed && (
                  <ol className="mp-steps">
                    {STEPS.map((label, i) => (
                      <li key={label} className={index !== undefined && i <= index ? 'done' : ''}>{label}</li>
                    ))}
                  </ol>
                )}

                {s.rejectReason && <p className="mp-sugg-note">{s.rejectReason}</p>}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
