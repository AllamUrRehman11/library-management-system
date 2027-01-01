'use client';

// Small shared pieces for the portal screens: a field wrapper, a status badge, and an empty table message.
// They only lay things out. Every screen calls services for its data.

export function Field({ label, children, wide = false }) {
  return (
    <div className={`field${wide ? ' field-wide' : ''}`}>
      <label>{label}</label>
      {children}
    </div>
  );
}

export function Badge({ tone = 'queued', children }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function NoRows({ text = 'Nothing to show yet.' }) {
  return <p className="muted small">{text}</p>;
}

export function Section({ title, hint, children }) {
  return (
    <section className="panel portal-section">
      <h3>{title}</h3>
      {hint && <p className="muted">{hint}</p>}
      {children}
    </section>
  );
}
