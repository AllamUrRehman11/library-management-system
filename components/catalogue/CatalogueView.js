'use client';

// CatalogueView: the library as a shelf of book spines. Search and filters sit above it.
// Click a spine to open the book: its cover, author, and each copy's state.
// Members can reserve a title that has no free copy. Librarians see barcodes.

import { useEffect, useRef, useState } from 'react';
import { catalogService } from '@/lib/services/catalog-service';
import { reservationService } from '@/lib/services/reservation-service';
import { authService } from '@/lib/services/auth-service';
import EmptyState from '@/components/ui/EmptyState';

export default function CatalogueView({ role }) {
  const [search, setSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [categories, setCategories] = useState([]);
  const [titles, setTitles] = useState(null); // null while loading
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null); // full title detail for the open book
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    let active = true;
    catalogService.listCategories().then((data) => active && setCategories(data)).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    setError('');
    catalogService
      .listTitles({ query: debouncedQuery, categoryId, availableOnly })
      .then((data) => active && setTitles(data))
      .catch((err) => {
        if (active) {
          setError(err.message);
          setTitles([]);
        }
      });
    return () => { active = false; };
  }, [debouncedQuery, categoryId, availableOnly]);

  async function openTitle(titleId) {
    setNotice(null);
    try {
      const detail = await catalogService.getTitle(titleId);
      setSelected(detail);
      dialogRef.current?.showModal();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReserve() {
    const session = authService.getSession();
    if (!session || !selected) return;
    setBusy(true);
    try {
      const result = await reservationService.reserve({ memberId: session.userId, titleId: selected.id });
      setNotice({ type: 'ok', text: `Reserved. You are number ${result.position} in the queue.` });
      refreshDetail(selected.id);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function refreshDetail(titleId) {
    const detail = await catalogService.getTitle(titleId);
    setSelected(detail);
  }

  const available = selected?.copies?.filter((copy) => copy.status === 'available').length ?? 0;

  return (
    <section>
      <div className="catalogue-filters">
        <input
          className="input"
          type="search"
          placeholder="Search by title, author or ISBN"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search catalogue"
        />
        <select className="input" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
        <label className="toggle">
          <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} />
          On the shelf only
        </label>
      </div>

      {error && <p className="error">{error}</p>}

      {titles === null && <div className="skeleton" />}
      {titles && titles.length === 0 && <EmptyState icon="📚" title="No titles match" text="Try another search, or clear the filters." />}

      {titles && titles.length > 0 && (
        <div className="shelf" role="list" aria-label="Books on the shelf">
          {titles.map((item) => (
            <button
              key={item.id}
              type="button"
              role="listitem"
              className="spine"
              style={{ '--c': item.coverColor, '--h': `${200 + ((item.title.length * 37) % 70)}px` }}
              aria-label={`${item.title} by ${item.author}`}
              onClick={() => openTitle(item.id)}
            >
              <span>{item.title}</span>
            </button>
          ))}
        </div>
      )}

      <dialog ref={dialogRef} aria-labelledby="book-title">
        {selected && (
          <div className="book-detail">
            <div className="book-cover" style={{ '--c': selected.coverColor }}>{selected.title}</div>
            <div className="book-info">
              <h2 id="book-title">{selected.title}</h2>
              <p className="muted">{selected.author}, {selected.publishedYear}</p>
              <p className="muted small">{selected.categoryName}</p>

              {selected.copies.length === 0 && <p className="muted">This title is available as an e-book.</p>}
              {selected.copies.map((copy, index) => (
                <p key={copy.id} className="copy-line small">
                  Copy {index + 1}: {copy.status === 'available' ? '🟢 On the shelf' : `🔴 ${copy.status.replace('_', ' ')}`}
                  {role === 'librarian' && <span className="muted"> · {copy.barcode}</span>}
                </p>
              ))}

              {role === 'member' && available > 0 && (
                <div className="shelf-hint">
                  <strong>This book is on the shelf.</strong>
                  <span className="small">
                    Ask the librarian at the desk and they will issue it to you.
                    {selected.copies.find((c) => c.status === 'available')?.shelfLocation &&
                      ` Shelf location: ${selected.copies.find((c) => c.status === 'available').shelfLocation}.`}
                  </span>
                </div>
              )}
              {role === 'member' && available === 0 && selected.copies.length > 0 && (
                <button className="btn" type="button" disabled={busy} onClick={handleReserve}>
                  {busy ? 'Reserving...' : 'Reserve this book'}
                </button>
              )}
              {notice && <p className={notice.type === 'ok' ? 'notice notice-ok' : 'error'}>{notice.text}</p>}

              <div className="row-actions">
                <button className="btn btn-secondary" type="button" onClick={() => dialogRef.current?.close()}>Close</button>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
