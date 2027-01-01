// TitleCard: one book in a grid. Kept for screens that prefer cards to the shelf.
export default function TitleCard({ item, role, delay = 0, onReserve, reserving = false }) {
  const isAvailable = item.availableCopies > 0;
  return (
    <article className="title-card" style={{ animationDelay: `${delay}ms` }}>
      <div className="title-cover" style={{ background: `linear-gradient(135deg, ${item.coverColor}, #1e1b4b)` }} aria-hidden="true">
        {item.title.slice(0, 1)}
      </div>
      <div className="title-body">
        <h3>{item.title}</h3>
        <p className="muted">{item.author} · {item.publishedYear}</p>
        <div className="title-meta">
          <span className={`badge ${isAvailable ? 'badge-available' : 'badge-out'}`}>
            {isAvailable ? `${item.availableCopies} available` : 'Not available'}
          </span>
          {role === 'librarian' && <span className="muted small">{item.totalCopies} copies</span>}
        </div>
        {role === 'member' && !isAvailable && (
          <button className="btn full" type="button" disabled={!onReserve || reserving} onClick={() => onReserve?.(item.id)}>
            {reserving ? 'Reserving...' : 'Reserve this book'}
          </button>
        )}
      </div>
    </article>
  );
}
