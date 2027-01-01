'use client';

// Reports (FR-A9): popular books, overdue items, fine collection, circulation by month, lost books, member activity.
// Every report can be downloaded as CSV.
import { useState } from 'react';
import { reportsService, toCsv } from '@/lib/services/reports-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { Section, NoRows } from '@/components/portal/ui';
import { downloadText } from '@/lib/utils/download';
import { money, formatMonth } from '@/lib/utils/format';

const REPORTS = {
  popular: {
    label: 'Popular books',
    load: (a) => reportsService.popularBooks(a),
    columns: [{ key: 'title', label: 'Book' }, { key: 'loans', label: 'Loans' }],
  },
  overdue: {
    label: 'Overdue items',
    load: (a) => reportsService.overdueItems(a),
    columns: [{ key: 'member', label: 'Member' }, { key: 'title', label: 'Book' }, { key: 'dueAt', label: 'Due' }, { key: 'daysOverdue', label: 'Days overdue' }],
  },
  fines: {
    label: 'Fine collection',
    load: (a) => reportsService.fineCollection(a),
    columns: [{ key: 'month', label: 'Month' }, { key: 'charged', label: 'Charged (PKR)' }, { key: 'collected', label: 'Collected (PKR)' }],
  },
  circulation: {
    label: 'Circulation by month',
    load: (a) => reportsService.circulationByMonth(a),
    columns: [{ key: 'month', label: 'Month' }, { key: 'loans', label: 'Loans started' }],
  },
  lost: {
    label: 'Lost books',
    load: (a) => reportsService.lostBooks(a),
    columns: [{ key: 'barcode', label: 'Barcode' }, { key: 'title', label: 'Book' }, { key: 'member', label: 'Member' }, { key: 'charged', label: 'Charged (PKR)' }],
  },
  members: {
    label: 'Member activity',
    load: (a) => reportsService.memberActivity(a),
    columns: [{ key: 'member', label: 'Member' }, { key: 'memberType', label: 'Type' }, { key: 'loans', label: 'Loans' }, { key: 'active', label: 'Active' }, { key: 'fines', label: 'Fines (PKR)' }],
  },
};

export default function Reports() {
  const actor = authService.getSession();
  const [key, setKey] = useState('popular');
  const report = REPORTS[key];
  const data = useLoader(() => report.load(actor), [], [key]);

  return (
    <Section title="Reports" hint="Download any report as a CSV file.">
      <div className="toolbar">
        <select className="input" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Report">
          {Object.entries(REPORTS).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
        </select>
        <button className="btn btn-secondary" disabled={!data.data?.length} onClick={() => downloadText(`${key}.csv`, toCsv(data.data, report.columns))}>
          Download CSV
        </button>
      </div>
      {data.error && <p className="error">{data.error}</p>}
      {data.data?.length === 0 && <NoRows text="No data for this report yet." />}
      {data.data?.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>{report.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {data.data.map((row, i) => (
                <tr key={i}>
                  {report.columns.map((c) => (
                    <td key={c.key}>{c.key === 'month' ? formatMonth(row[c.key]) : typeof row[c.key] === 'number' && c.label.includes('PKR') ? money(row[c.key]).replace('PKR ', '') : row[c.key]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
