'use client';

// Ratings (FR-S11): rate a book I have borrowed, and read other members' ratings.
import { useState } from 'react';
import { ratingService } from '@/lib/services/rating-service';
import { catalogService } from '@/lib/services/catalog-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function Ratings() {
  const actor = authService.getSession();
  const titles = useLoader(() => catalogService.listTitles());
  const [titleId, setTitleId] = useState('');
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const ratings = useLoader(() => (titleId ? ratingService.listForTitle(actor, titleId) : Promise.resolve(null)), ['rating:changed'], [titleId]);
  const { notice, run } = useNotice();

  return (
    <>
      <Section title="Rate a book" hint="You can rate a book after you have borrowed it.">
        <div className="form-grid">
          <div className="field">
            <label>Book</label>
            <select className="input" value={titleId} onChange={(e) => setTitleId(e.target.value)}>
              <option value="">Choose a book</option>
              {titles.data?.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Stars</label>
            <select className="input" value={stars} onChange={(e) => setStars(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="field field-wide"><label>Comment (optional)</label><input className="input" value={comment} onChange={(e) => setComment(e.target.value)} /></div>
        </div>
        <button className="btn" disabled={!titleId} onClick={() => run(() => ratingService.rate({ actor, titleId, stars, comment }), 'Thanks. Your rating is saved.', () => { setComment(''); ratings.reload(); })}>
          Save rating
        </button>
        <NoticeBar notice={notice} />
      </Section>
      {titleId && (
        <Section title="What members say">
          {ratings.data && (
            <p className="small">{ratings.data.count === 0 ? 'No ratings yet.' : `Average ${ratings.data.average.toFixed(1)} from ${ratings.data.count} rating(s).`}</p>
          )}
          {ratings.data?.items.length === 0 && <NoRows />}
          {ratings.data?.items.map((r) => (
            <p key={r.id} className="small">{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)} {r.memberName}, {formatDate(r.createdAt)}: {r.comment}</p>
          ))}
        </Section>
      )}
    </>
  );
}
