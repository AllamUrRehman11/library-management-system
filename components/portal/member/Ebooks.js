'use client';

// E-books (FR-S10): read an e-book if a reader slot is free, and see when the access expires.
import { useState } from 'react';
import { ebookService } from '@/lib/services/ebook-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function Ebooks() {
  const actor = authService.getSession();
  const ebooks = useLoader(() => ebookService.list(actor), ['ebook:changed', 'clock:changed']);
  const [access, setAccess] = useState({});
  const { notice, run } = useNotice();

  return (
    <Section title="E-books" hint="Each e-book has a few reader slots. If they are all taken, try again later.">
      <NoticeBar notice={notice} />
      {ebooks.data?.length === 0 && <NoRows />}
      {ebooks.data?.map((e) => (
        <div key={e.id} className="toolbar">
          <strong>{e.titleName}</strong>
          {e.expired ? <Badge tone="expired">Licence expired</Badge> : <span className="muted small">{e.slotsFree} of {e.readerLimit} slots free</span>}
          {e.myAccessUntil && <span className="small">You can read until {formatDate(e.myAccessUntil)}</span>}
          <button className="btn btn-small" disabled={e.expired || (e.slotsFree === 0 && !e.myAccessUntil)}
            onClick={() => run(() => ebookService.read({ actor, ebookId: e.id }), 'Reader opened.', (r) => { setAccess({ ...access, [e.id]: r.accessUntil }); ebooks.reload(); })}>
            Read now
          </button>
        </div>
      ))}
    </Section>
  );
}
