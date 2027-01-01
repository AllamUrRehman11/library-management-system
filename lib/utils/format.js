// Formats an ISO date string for people to read, e.g. "4 Jan 2027".
export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// Formats an amount in rupees, e.g. "PKR 1,850".
export function money(amount) {
  return `PKR ${Number(amount ?? 0).toLocaleString('en-PK')}`;
}

// Formats a YYYY-MM month, e.g. "Jan 2027".
export function formatMonth(yyyyMm) {
  if (!yyyyMm) return '';
  const [year, month] = yyyyMm.split('-');
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}
