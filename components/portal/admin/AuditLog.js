'use client';

// Audit log (FR-A8): fine waivers, inventory changes, role changes and rule changes, newest first.
import { auditService } from '@/lib/services/audit-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { Section, NoRows } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function AuditLog() {
  const actor = authService.getSession();
  const log = useLoader(() => auditService.list(actor));
  return (
    <Section title="Audit log" hint="Every change made by admins and librarians.">
      {log.error && <p className="error">{log.error}</p>}
      {log.data?.length === 0 && <NoRows />}
      {log.data?.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th><th>Detail</th></tr></thead>
            <tbody>
              {log.data.map((e) => (
                <tr key={e.id}>
                  <td>{formatDate(e.at)}</td>
                  <td>{e.actorRole}</td>
                  <td><code>{e.action}</code></td>
                  <td>{e.subject}</td>
                  <td className="small">{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
