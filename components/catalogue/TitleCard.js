// TitleCard: one book in the catalogue grid.
// Librarians see copy counts. Members see availability and can reserve a title that has no free copy.

export default function TitleCard({ item, role, delay = 0, onReserve, reserving = false }) {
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
          isAvailable ? (
            <p className="muted small">On the shelf. Borrow it at the desk.</p>
          ) : (
            <button
              className="btn full"
              type="button"
              disabled={!onReserve || reserving}
              onClick={() => onReserve?.(item.id)}
            >
              {reserving ? 'Reserving...' : 'Reserve this book'}
            </button>
          )
        )}
      </div>
    </article>
  );
}
