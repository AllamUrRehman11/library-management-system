'use client';

// E-books (FR-S10): each e-book shows its reader slots. Read now opens the reader when a slot is free.
import { ebookService } from '@/lib/services/ebook-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Badge } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function Ebooks() {
  const actor = authService.getSession();
  const ebooks = useLoader(() => ebookService.list(actor), ['ebook:changed', 'clock:changed']);
  const { notice, run } = useNotice();

  return (
    <section>
      <NoticeBar notice={notice} />

      {ebooks.data?.length === 0 && (
        <div className="mp-empty">
          <span className="mp-empty-icon">📚</span>
          <h4>No e-books yet</h4>
          <p>The library has not added any e-books. Check again later.</p>
        </div>
      )}

      <div className="mp-ebook-grid">
        {ebooks.data?.map((e, index) => {
          const slotsInUse = e.readerLimit - e.slotsFree;
          const noSlot = e.slotsFree === 0 && !e.myAccessUntil;
          return (
            <article key={e.id} className={`mp-ebook${e.expired ? ' is-expired' : ''}`} style={{ animationDelay: `${index * 70}ms` }}>
              <div className="mp-ebook-cover">
                <span>{e.titleName}</span>
              </div>

              <div className="mp-ebook-body">
                <h4>{e.titleName}</h4>

                {e.expired ? (
                  <Badge tone="expired">Licence expired</Badge>
                ) : (
                  <div className="mp-slots" aria-label={`${e.slotsFree} of ${e.readerLimit} reader slots free`}>
                    {Array.from({ length: e.readerLimit }, (_, n) => (
                      <span key={n} className={`slot-dot${n < slotsInUse ? ' taken' : ''}`} />
                    ))}
                    <span className="small muted">{e.slotsFree} of {e.readerLimit} free</span>
                  </div>
                )}

                {e.myAccessUntil && <p className="small">You can read until {formatDate(e.myAccessUntil)}</p>}

                <button
                  className="btn btn-small"
                  disabled={e.expired || noSlot}
                  onClick={() => run(() => ebookService.read({ actor, ebookId: e.id }), 'Reader opened.', () => ebooks.reload())}
                >
                  {e.myAccessUntil ? 'Open reader' : 'Read now'}
                </button>
                {noSlot && !e.expired && <p className="small muted">All reader slots are taken. Try again later.</p>}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
