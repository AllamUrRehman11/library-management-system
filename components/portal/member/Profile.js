'use client';

// My profile: an ID card with my details and activity, and a form to update my name, phone, email or password.
import { useEffect, useState } from 'react';
import { accountService } from '@/lib/services/account-service';
import { circulationService } from '@/lib/services/circulation-service';
import { reservationService } from '@/lib/services/reservation-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Field } from '@/components/portal/ui';

const EMPTY = { fullName: '', phone: '', email: '', password: '' };

export default function Profile() {
  const actor = authService.getSession();
  const [form, setForm] = useState(EMPTY);
  const { notice, run } = useNotice();
  const me = useLoader(() => accountService.getMe(actor));
  const active = useLoader(() => circulationService.listLoans(actor, { activeOnly: true }), ['loan:changed']);
  const all = useLoader(() => circulationService.listLoans(actor), ['loan:changed']);
  const reserved = useLoader(() => reservationService.listForMember(actor.userId), ['reservation:changed']);

  // Fill the form from the saved account once it has loaded.
  useEffect(() => {
    if (me.data) {
      setForm({ fullName: me.data.fullName ?? '', phone: me.data.phone ?? '', email: me.data.email ?? '', password: '' });
    }
  }, [me.data]);

  const name = me.data?.fullName ?? actor?.fullName ?? '';
  const initial = (name || '?')[0].toUpperCase();
  const memberType = me.data?.memberType ? capitalise(me.data.memberType) : 'Library member';
  const queued = reserved.data?.filter((r) => r.state === 'queued' || r.state === 'held').length ?? 0;
  const read = (all.data ?? []).filter((l) => l.state !== 'active').length;

  function save(event) {
    event.preventDefault();
    run(
      () =>
        accountService.updateProfile(actor, {
          fullName: form.fullName,
          phone: form.phone,
          email: form.email,
          password: form.password || undefined,
        }),
      'Your details are saved.',
      () => {
        setForm((current) => ({ ...current, password: '' }));
        me.reload();
      }
    );
  }

  return (
    <div className="mp-grid">
      <section className="mp-ticket" aria-label="Membership card">
        <div className="mp-ticket-avatar">{initial}</div>
        <h2>{name}</h2>
        <p className="mp-ticket-role">{memberType}</p>

        <dl className="mp-ticket-facts">
          <div>
            <dt>Username</dt>
            <dd>{me.data?.username ?? '...'}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd>{me.data?.phone || 'Not added yet'}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{me.data?.email || 'Not added yet'}</dd>
          </div>
        </dl>

        <div className="mp-ticket-stats">
          <span>
            <b>{active.data?.length ?? 0}</b>
            On loan
          </span>
          <span>
            <b>{queued}</b>
            Reserved
          </span>
          <span>
            <b>{read}</b>
            Returned
          </span>
        </div>
      </section>

      <section className="mp-card">
        <h3>Edit details</h3>
        <p className="mp-sub">Your username cannot be changed. Phone and email are optional, but they help the desk reach you.</p>

        <form className="form-grid" onSubmit={save}>
          <Field label="Full name" wide>
            <input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
          </Field>
          <Field label="Phone number">
            <input className="input" type="tel" placeholder="+92 300 1234567" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          <Field label="New password (leave blank to keep the current one)" wide>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </Field>
          <div className="mp-actions">
            <button className="btn" type="submit">Save changes</button>
          </div>
        </form>
        <NoticeBar notice={notice} />
      </section>
    </div>
  );
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
