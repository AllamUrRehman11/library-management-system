'use client';

// Categories (FR-A5). A category with titles in it cannot be removed.
import { useState } from 'react';
import { categoryService } from '@/lib/services/category-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows } from '@/components/portal/ui';

export default function Categories() {
  const actor = authService.getSession();
  const categories = useLoader(() => categoryService.list(actor));
  const [name, setName] = useState('');
  const [drafts, setDrafts] = useState({});
  const { notice, run } = useNotice();

  return (
    <>
      <Section title="Add a category">
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); run(() => categoryService.add(actor, name), 'Category added.', () => { setName(''); categories.reload(); }); }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" />
          <button className="btn" type="submit">Add</button>
        </form>
        <NoticeBar notice={notice} />
      </Section>
      <Section title="Categories">
        {categories.data?.length === 0 && <NoRows />}
        {categories.data?.map((c) => (
          <div key={c.id} className="toolbar">
            <input className="input" value={drafts[c.id] ?? c.name} onChange={(e) => setDrafts({ ...drafts, [c.id]: e.target.value })} />
            <button className="btn btn-secondary btn-small" onClick={() => run(() => categoryService.rename(actor, c.id, drafts[c.id] ?? c.name), 'Renamed.', () => categories.reload())}>Rename</button>
            <button className="btn btn-secondary btn-small" onClick={() => run(() => categoryService.remove(actor, c.id), 'Category removed.', () => categories.reload())}>Remove</button>
          </div>
        ))}
      </Section>
    </>
  );
}
