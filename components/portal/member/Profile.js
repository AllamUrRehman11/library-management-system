'use client';

// My profile: an ID card with my activity, and a form to change my name or password.
import { useEffect, useState } from 'react';
import { accountService } from '@/lib/services/account-service';
import { circulationService } from '@/lib/services/circulation-service';
import { reservationService } from '@/lib/services/reservation-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';

export default function Profile() {
  const actor = authService.getSession();
  const [fullName, setFullName] = useState(actor?.fullName ?? '');
  const [password, setPassword] = useState('');
  const { notice, run } = useNotice();
  const active = useLoader(() => circulationService.listLoans(actor, { activeOnly: true }), ['loan:changed']);
  const all = useLoader(() => circulationService.listLoans(actor), ['loan:changed']);
  const reserved = useLoader(() => reservationService.listForMember(actor.userId), ['reservation:changed']);

  useEffect(() => setFullName(actor?.fullName ?? ''), [actor?.fullName]);

  const initial = (actor?.fullName ?? '?')[0];

  return (
    <div className="two-col">
      <section className="id-card">
        <div className="id-avatar">{initial}</div>
        <h2 style={{ marginTop: 10 }}>{actor?.fullName}</h2>
        <p className="small">Library member</p>
        <div className="id-stats">
          <span><b>{active.data?.length ?? 0}</b>On loan</span>
          <span><b>{reserved.data?.filter((r) => r.state === 'queued' || r.state === 'held').length ?? 0}</b>Reserved</span>
          <span><b>{(all.data ?? []).filter((l) => l.state !== 'active').length}</b>Read</span>
        </div>
      </section>

      <section className="box">
        <h3>Edit details</h3>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => accountService.updateProfile(actor, { fullName, password: password || undefined }), 'Profile saved.', () => {
              setPassword('');
            });
          }}
        >
          <div className="field field-wide">
            <label htmlFor="pf-name">Full name</label>
            <input id="pf-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div className="field field-wide">
            <label htmlFor="pf-pass">New password (leave blank to keep the current one)</label>
            <input id="pf-pass" className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} />
          </div>
          <button className="btn" type="submit">Save changes</button>
        </form>
        <NoticeBar notice={notice} />
      </section>
    </div>
  );
}
