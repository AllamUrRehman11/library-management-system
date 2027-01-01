'use client';

// CatalogueView: search, category filter, the title grid, and (for members) reserving a title.
// It calls the services only. The search waits 250 ms after typing, to avoid a request per key press.

import { useEffect, useState } from 'react';
import { catalogService } from '@/lib/services/catalog-service';
import { reservationService } from '@/lib/services/reservation-service';
import { authService } from '@/lib/services/auth-service';
import TitleCard from '@/components/catalogue/TitleCard';
import EmptyState from '@/components/ui/EmptyState';

export default function CatalogueView({ role }) {
  const [search, setSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [categories, setCategories] = useState([]);
  // null means "still loading", an array means "loaded" (possibly empty).
  const [titles, setTitles] = useState(null);
  const [error, setError] = useState('');
  const [reservingId, setReservingId] = useState(null);
  const [notice, setNotice] = useState(null); // { type: 'ok' | 'error', text }

  // Load the category list once.
  useEffect(() => {
    let active = true;
    catalogService
      .listCategories()
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => {
        // The filter still works with "All categories" if this fails.
      });
    return () => {
      active = false;
    };
  }, []);

  // Debounce the search box.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Reload titles whenever a filter changes.
  useEffect(() => {
    let active = true;
    setError('');
    catalogService
      .listTitles({ query: debouncedQuery, categoryId, availableOnly })
      .then((data) => {
        if (active) setTitles(data);
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setTitles([]);
        }
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, categoryId, availableOnly]);

  // A member joins the queue for a title that has no free copy.
  async function handleReserve(titleId) {
    const session = authService.getSession();
    if (!session) return;

    setReservingId(titleId);
    setNotice(null);
    try {
      const result = await reservationService.reserve({ memberId: session.userId, titleId });
      setNotice({ type: 'ok', text: `Reserved. You are number ${result.position} in the queue.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setReservingId(null);
    }
  }

  return (
    <section>
      <div className="toolbar panel">
        <input
          className="input"
          type="search"
          placeholder="Search by title, author or ISBN"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search catalogue"
        />

        <select
          className="input"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>

        <label className="toggle">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(event) => setAvailableOnly(event.target.checked)}
          />
          Available only
        </label>
      </div>

      {notice && <p className={notice.type === 'ok' ? 'notice notice-ok' : 'error'}>{notice.text}</p>}
      {error && <p className="error">{error}</p>}

      {titles === null && (
        <div className="title-grid">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="skeleton" />
          ))}
        </div>
      )}

      {titles && titles.length === 0 && (
        <EmptyState title="No titles match" text="Try another search, or clear the filters." />
      )}

      {titles && titles.length > 0 && (
        <div className="title-grid">
          {titles.map((item, index) => (
            <TitleCard
              key={item.id}
              item={item}
              role={role}
              delay={Math.min(index * 60, 600)}
              onReserve={handleReserve}
              reserving={reservingId === item.id}
            />
          ))}
        </div>
      )}
    </section>
  );
}
