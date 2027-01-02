'use client';

// Manage titles (FR-L2, FR-L11, FR-L14): add print or digital titles, edit and remove titles,
// add, repair and withdraw copies, import a JSON file with ISBN checks, and print barcode labels.
import { useState } from 'react';
import { catalogueAdminService } from '@/lib/services/catalogue-admin-service';
import { catalogService } from '@/lib/services/catalog-service';
import { categoryService } from '@/lib/services/category-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge, Field } from '@/components/portal/ui';
import { money } from '@/lib/utils/format';

const CATALOGUE_EVENTS = ['catalogue:changed', 'loan:changed'];
const EMPTY = { kind: 'print', title: '', author: '', isbn: '', categoryId: 'cat-cs', publishedYear: '', price: '', copies: 1, shelfLocation: 'CS-A1', description: '' };

export default function ManageTitles() {
  const actor = authService.getSession();
  const titles = useLoader(() => catalogService.listTitles(), CATALOGUE_EVENTS);
  const categories = useLoader(() => categoryService.list(actor));
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(null);
  const [copyForm, setCopyForm] = useState({ shelfLocation: 'CS-A1', condition: 'Good' });
  const [importReport, setImportReport] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const { notice, run } = useNotice();
  const detail = useLoader(() => (selected ? catalogService.getTitle(selected) : Promise.resolve(null)), CATALOGUE_EVENTS, [selected]);

  async function create(event) {
    event.preventDefault();
    await run(() => catalogueAdminService.createItem(actor, form), (t) => `Added "${t.title}".`, () => { setForm(EMPTY); titles.reload(); });
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = await run(() => catalogueAdminService.importTitles(actor, text), (r) => `${r.accepted} book(s) added, ${r.rejected.length} rejected.`, () => titles.reload());
    if (result) setImportReport(result);
    event.target.value = '';
  }

  function printLabels() {
    const copies = detail.data?.copies ?? [];
    const win = window.open('', '_blank');
    if (!win) return;
    const labels = copies.map((c) => `<div class="label"><strong>${detail.data.title}</strong><br/>${c.barcode}<br/>${c.shelfLocation}</div>`).join('');
    win.document.write(`<html><head><title>Labels</title><style>.label{border:1px dashed #333;width:220px;padding:8px;margin:6px;display:inline-block;font:12px sans-serif}</style></head><body>${labels}<script>window.print()</script></body></html>`);
    win.document.close();
  }

  // Search by title, author or ISBN, and narrow by print or e-book, so long lists are easy to scan.
  const needle = query.trim().toLowerCase();
  const shownTitles = (titles.data ?? []).filter((t) => {
    const textMatch = !needle || [t.title, t.author, t.isbn ?? ''].some((v) => v.toLowerCase().includes(needle));
    const typeMatch = typeFilter === 'all' || (typeFilter === 'digital' ? t.format === 'digital' : t.format !== 'digital');
    return textMatch && typeMatch;
  });

  return (
    <>
      <NoticeBar notice={notice} />
      <Section title="Add a title" hint="Print books come with copies. Digital titles are e-books with reader slots.">
        <form className="form-grid" onSubmit={create}>
          <Field label="Type">
            <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="print">Print book</option>
              <option value="digital">E-book</option>
            </select>
          </Field>
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
          <Field label="Author"><input className="input" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required /></Field>
          <Field label="ISBN"><input className="input" value={form.isbn} onChange={(e) => setForm({ ...form, isbn: e.target.value })} /></Field>
          <Field label="Category">
            <select className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Year"><input className="input" type="number" value={form.publishedYear} onChange={(e) => setForm({ ...form, publishedYear: e.target.value })} /></Field>
          {form.kind === 'print' && (
            <>
              <Field label="Price (PKR)"><input className="input" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
              <Field label="Copies"><input className="input" type="number" min="1" max="50" value={form.copies} onChange={(e) => setForm({ ...form, copies: e.target.value })} /></Field>
              <Field label="Shelf"><input className="input" value={form.shelfLocation} onChange={(e) => setForm({ ...form, shelfLocation: e.target.value })} /></Field>
            </>
          )}
          <Field label="Description" wide><input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <button className="btn" type="submit">Add title</button>
        </form>
      </Section>

      <Section title="Import books from a JSON file" hint="An array of books with title, author, isbn (ISBN-13), categoryId, price and copies. Bad rows are listed, good rows are kept.">
        <input type="file" accept="application/json,.json" onChange={importFile} aria-label="JSON file" />
        {importReport && importReport.rejected.length > 0 && (
          <table className="data-table">
            <thead><tr><th>Row</th><th>Title</th><th>Reason</th></tr></thead>
            <tbody>{importReport.rejected.map((r) => <tr key={r.row}><td>{r.row}</td><td>{r.title}</td><td>{r.reason}</td></tr>)}</tbody>
          </table>
        )}
      </Section>

      <Section title="Titles and copies">
        {titles.data?.length === 0 && <NoRows />}
        {titles.data?.length > 0 && (
          <>
            <div className="member-filter">
              <input
                className="input"
                type="search"
                placeholder="Search by title, author or ISBN"
                aria-label="Search titles"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select className="input" aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="all">All types</option>
                <option value="print">Print books</option>
                <option value="digital">E-books</option>
              </select>
            </div>
            <p className="small muted">Showing {shownTitles.length} of {titles.data.length} titles</p>
            {shownTitles.length === 0 && <NoRows text="No titles match this search or type." />}
          </>
        )}
        {shownTitles.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Title</th><th>Author</th><th>Type</th><th>Copies</th><th>Price</th><th>Actions</th></tr></thead>
              <tbody>
                {shownTitles.map((t) => (
                  <tr key={t.id}>
                    <td>{t.title}</td>
                    <td>{t.author}</td>
                    <td><Badge tone={t.format === 'digital' ? 'held' : 'available'}>{t.format === 'digital' ? 'E-book' : 'Print'}</Badge></td>
                    <td>{t.format === 'digital' ? '-' : `${t.availableCopies}/${t.totalCopies} free`}</td>
                    <td>{t.format === 'digital' ? '-' : money(t.price)}</td>
                    <td className="row-actions">
                      <button className="btn btn-secondary btn-small" onClick={() => setSelected(selected === t.id ? null : t.id)}>{selected === t.id ? 'Close' : 'Copies'}</button>
                      <button className="btn btn-secondary btn-small" onClick={() => run(() => catalogueAdminService.removeTitle(actor, t.id), 'Title removed.', () => { setSelected(null); titles.reload(); })}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {detail.data && (
        <Section title={`Copies of ${detail.data.title}`}>
          {detail.data.copies.length === 0 && <NoRows text="No physical copies (e-book)." />}
          {detail.data.copies.length > 0 && (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Barcode</th><th>Shelf</th><th>Condition</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {detail.data.copies.map((c) => (
                    <tr key={c.id}>
                      <td>{c.barcode}</td><td>{c.shelfLocation}</td><td>{c.condition}</td>
                      <td>{c.status.replace('_', ' ')}</td>
                      <td className="row-actions">
                        {c.status === 'damaged' && <button className="btn btn-small" onClick={() => run(() => catalogueAdminService.repairCopy(actor, c.id), 'Repaired and back on the shelf.', () => detail.reload())}>Repaired</button>}
                        {['available', 'damaged', 'lost'].includes(c.status) && <button className="btn btn-secondary btn-small" onClick={() => run(() => catalogueAdminService.withdrawCopy(actor, c.id), 'Withdrawn.', () => detail.reload())}>Withdraw</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detail.data.format !== 'digital' && (
            <div className="toolbar">
              <input className="input input-compact" value={copyForm.shelfLocation} onChange={(e) => setCopyForm({ ...copyForm, shelfLocation: e.target.value })} aria-label="Shelf" />
              <select className="input input-compact" value={copyForm.condition} onChange={(e) => setCopyForm({ ...copyForm, condition: e.target.value })} aria-label="Condition">
                <option>Good</option>
                <option>Damaged</option>
              </select>
              <button className="btn btn-small" onClick={() => run(() => catalogueAdminService.addCopy(actor, detail.data.id, copyForm), 'Copy added.', () => { detail.reload(); titles.reload(); })}>Add copy</button>
              <button className="btn btn-secondary btn-small" onClick={printLabels}>Print barcode labels</button>
            </div>
          )}
        </Section>
      )}
    </>
  );
}
