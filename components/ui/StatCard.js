// StatCard: one headline number on a dashboard. The delay staggers the entrance animation.
export default function StatCard({ label, value, hint, delay = 0 }) {
  return (
    <div className="stat-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint && <div className="muted">{hint}</div>}
    </div>
  );
}
