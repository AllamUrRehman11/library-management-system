'use client';

// Accounts (FR-A2): admin creates, edits, changes roles and member types, and deactivates accounts.
import { useState } from 'react';
import { accountService } from '@/lib/services/account-service';
import { rulesService } from '@/lib/services/rules-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Field, Section, NoRows, Badge } from '@/components/portal/ui';

const ROLES = ['admin', 'librarian', 'member', 'acquisitions'];
const EMPTY = { fullName: '', username: '', password: '', role: 'librarian', memberType: 'student' };

export default function Accounts() {
  const actor = authService.getSession();
  const [form, setForm] = useState(EMPTY);
  const accounts = useLoader(() => accountService.list(actor));
  const rules = useLoader(() => rulesService.getRules(actor));
  const { notice, run } = useNotice();
  const types = rules.data?.memberTypes ?? [];

  async function create(event) {
    event.preventDefault();
    await run(() => accountService.create(actor, form), 'Account created.', () => {
      setForm(EMPTY);
      accounts.reload();
    });
  }

  return (
    <>
      <Section title="Create an account" hint="Members get a member type. The other roles do not.">
        <form className="form-grid" onSubmit={create}>
          <Field label="Full name"><input className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></Field>
          <Field label="Username"><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></Field>
          <Field label="Password (min 6)"><input className="input" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></Field>
          <Field label="Role">
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          {form.role === 'member' && (
            <Field label="Member type">
              <select className="input" value={form.memberType} onChange={(e) => setForm({ ...form, memberType: e.target.value })}>
                {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
          )}
          <button className="btn" type="submit">Create account</button>
        </form>
        <NoticeBar notice={notice} />
      </Section>

      <Section title="All accounts">
        {accounts.error && <p className="error">{accounts.error}</p>}
        {accounts.data?.length === 0 && <NoRows />}
        {accounts.data?.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Member type</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {accounts.data.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td>{u.username}</td>
                    <td>
                      <select className="input input-compact" value={u.role} disabled={u.id === actor.userId}
                        onChange={(e) => run(() => accountService.update(actor, u.id, { role: e.target.value }), 'Role changed and logged.', () => accounts.reload())}>
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td>
                      {u.role === 'member' ? (
                        <select className="input input-compact" value={u.memberType ?? ''}
                          onChange={(e) => run(() => accountService.update(actor, u.id, { memberType: e.target.value }), 'Member type updated.', () => accounts.reload())}>
                          {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                        </select>
                      ) : <span className="muted">-</span>}
                    </td>
                    <td><Badge tone={u.active ? 'available' : 'expired'}>{u.active ? 'Active' : 'Deactivated'}</Badge></td>
                    <td>
                      <button className="btn btn-secondary btn-small" disabled={u.id === actor.userId}
                        onClick={() => run(() => accountService.update(actor, u.id, { active: !u.active }), u.active ? 'Deactivated.' : 'Activated.', () => accounts.reload())}>
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
