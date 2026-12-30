'use client';

// CatalogueView: search, category filter and the title grid.
// It calls catalogService only. The search waits 250 ms after typing, to avoid a request per key press.

import { useEffect, useState } from 'react';
import { catalogService } from '@/lib/services/catalog-service';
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
            <TitleCard key={item.id} item={item} role={role} delay={Math.min(index * 60, 600)} />
          ))}
        </div>
      )}
    </section>
  );
}
