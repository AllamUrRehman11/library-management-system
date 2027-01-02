'use client';

// E-books (FR-L13): every digital resource, its reader slots in use, and its expiry.
import { ebookService } from '@/lib/services/ebook-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { Section, NoRows, Badge } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function EbooksDesk() {
  const actor = authService.getSession();
  const ebooks = useLoader(() => ebookService.list(actor), ['ebook:changed']);
  return (
    <Section title="E-books" hint="Add a digital title from Manage titles. A reader takes one of the slots for a set number of days.">
      {ebooks.error && <p className="error">{ebooks.error}</p>}
      {ebooks.data?.length === 0 && <NoRows />}
      {ebooks.data?.map((e, i) => (
        <div key={e.id} className="ebook-row" style={{ animationDelay: `${i * 0.12}s` }}>
          <div className="ebook-head">
            <strong>{e.titleName}</strong>
            <span className="muted small">expires {formatDate(e.expiresOn)}</span>
            {e.expired ? <Badge tone="expired">Expired</Badge> : <Badge tone="available">Open</Badge>}
          </div>
          <div className="ebook-slots" aria-label={`${e.slotsInUse} of ${e.readerLimit} reader slots in use`}>
            {Array.from({ length: e.readerLimit }, (_, k) => (
              <span
                key={k}
                className={`slot-dot${k < e.slotsInUse ? ' taken' : ''}`}
                style={{ animationDelay: `${i * 0.12 + k * 0.15 + 0.2}s` }}
              />
            ))}
            <span className="small">{e.slotsInUse}/{e.readerLimit} slots in use</span>
          </div>
        </div>
      ))}
    </Section>
  );
}
