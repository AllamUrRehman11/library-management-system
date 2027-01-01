'use client';

// Fine waivers (FR-A7). The admin approves or rejects a librarian's request, with a note. Both go to the audit log.
import { useState } from 'react';
import { fineService } from '@/lib/services/fine-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { money } from '@/lib/utils/format';

const TONE = { pending: 'queued', approved: 'available', rejected: 'expired' };

export default function Waivers() {
  const actor = authService.getSession();
  const waivers = useLoader(() => fineService.listWaivers(actor));
  const [notes, setNotes] = useState({});
  const { notice, run } = useNotice();

  return (
    <Section title="Waiver requests" hint="Librarians ask for a waiver with a reason. Your decision is logged.">
      <NoticeBar notice={notice} />
      {waivers.data?.length === 0 && <NoRows text="No waiver requests yet." />}
      {waivers.data?.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Book</th><th>Fine</th><th>Reason</th><th>Status</th><th>Decision</th></tr></thead>
            <tbody>
              {waivers.data.map((w) => (
                <tr key={w.id}>
                  <td>{w.titleName}</td>
                  <td>{money(w.fineOwed)} <span className="muted small">({w.fineReason})</span></td>
                  <td>{w.reason}</td>
                  <td><Badge tone={TONE[w.state]}>{w.state}</Badge></td>
                  <td>
                    {w.state === 'pending' && (
                      <div className="row-actions">
                        <input className="input input-compact" placeholder="Note" value={notes[w.id] ?? ''} onChange={(e) => setNotes({ ...notes, [w.id]: e.target.value })} />
                        <button className="btn btn-small" onClick={() => run(() => fineService.decideWaiver({ actor, waiverId: w.id, approve: true, note: notes[w.id] }), 'Waiver approved.', () => waivers.reload())}>Approve</button>
                        <button className="btn btn-secondary btn-small" onClick={() => run(() => fineService.decideWaiver({ actor, waiverId: w.id, approve: false, note: notes[w.id] }), 'Waiver rejected.', () => waivers.reload())}>Reject</button>
                      </div>
                    )}
                    {w.state !== 'pending' && <span className="muted small">{w.decisionNote || '-'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
