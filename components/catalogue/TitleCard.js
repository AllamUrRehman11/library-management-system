// TitleCard: one book in the catalogue grid.
// Librarians see copy counts. Members see whether a copy is free (reserving arrives on Day 3).

export default function TitleCard({ item, role, delay = 0 }) {
  const isAvailable = item.availableCopies > 0;

  return (
    <article className="title-card" style={{ animationDelay: `${delay}ms` }}>
      <div
        className="title-cover"
        style={{ background: `linear-gradient(135deg, ${item.coverColor}, #1e1b4b)` }}
        aria-hidden="true"
      >
        {item.title.slice(0, 1)}
      </div>

      <div className="title-body">
        <h3>{item.title}</h3>
        <p className="muted">
          {item.author} · {item.publishedYear}
        </p>
        <p className="muted small">{item.categoryName}</p>

        <div className="title-meta">
          <span className={`badge ${isAvailable ? 'badge-available' : 'badge-out'}`}>
            {isAvailable ? `${item.availableCopies} available` : 'Not available'}
          </span>
          {role === 'librarian' && <span className="muted small">{item.totalCopies} copies</span>}
        </div>

        {role === 'member' && (
          <button className="btn btn-secondary full" type="button" disabled title="Reservations arrive on Day 3">
            Reserve (coming soon)
          </button>
        )}
      </div>
    </article>
  );
}
