// EmptyState: shown when a list has nothing to display, or a feature is not built yet.
export default function EmptyState({ icon = '🗂️', title, text }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        {icon}
      </div>
      <h3>{title}</h3>
      {text && <p className="muted">{text}</p>}
    </div>
  );
}
