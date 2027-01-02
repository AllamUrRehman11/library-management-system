'use client';

// Ratings (FR-S11): rate a book I have borrowed, and read what other members say about it.
import { useState } from 'react';
import { ratingService } from '@/lib/services/rating-service';
import { catalogService } from '@/lib/services/catalog-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Field } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

const STARS = [1, 2, 3, 4, 5];

export default function Ratings() {
  const actor = authService.getSession();
  const titles = useLoader(() => catalogService.listTitles());
  const [titleId, setTitleId] = useState('');
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const ratings = useLoader(() => (titleId ? ratingService.listForTitle(actor, titleId) : Promise.resolve(null)), ['rating:changed'], [titleId]);
  const { notice, run } = useNotice();

  const chosen = titles.data?.find((t) => t.id === titleId);

  return (
    <div className="mp-grid">
      <section className="mp-card">
        <h3>Rate a book</h3>
        <p className="mp-sub">You can rate a book after you have borrowed it.</p>

        <div className="form-grid">
          <Field label="Book" wide>
            <select className="input" value={titleId} onChange={(e) => setTitleId(e.target.value)}>
              <option value="">Choose a book</option>
              {titles.data?.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </Field>

          <Field label="Your rating" wide>
            <div className="mp-stars" role="radiogroup" aria-label="Stars">
              {STARS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={stars === n}
                  aria-label={`${n} star${n > 1 ? 's' : ''}`}
                  className={`mp-star${n <= stars ? ' on' : ''}`}
                  onClick={() => setStars(n)}
                >
                  ★
                </button>
              ))}
              <span className="small muted">{stars} of 5</span>
            </div>
          </Field>

          <Field label="Comment (optional)" wide>
            <textarea className="input" rows={3} maxLength={300} placeholder="What did you think of it?" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>

          <div className="mp-actions">
            <button
              className="btn"
              disabled={!titleId}
              onClick={() =>
                run(
                  () => ratingService.rate({ actor, titleId, stars: Number(stars), comment }),
                  'Thanks. Your rating is saved.',
                  () => {
                    setComment('');
                    ratings.reload();
                  }
                )
              }
            >
              Save rating
            </button>
          </div>
        </div>
        <NoticeBar notice={notice} />
      </section>

      <section className="mp-card">
        <h3>What members say</h3>
        {!titleId && <p className="mp-sub">Choose a book to see its ratings and comments.</p>}

        {titleId && (
          <>
            <p className="mp-sub">{chosen?.title}</p>
            {ratings.data && ratings.data.count > 0 && (
              <div className="mp-rating-summary">
                <b>{ratings.data.average.toFixed(1)}</b>
                <div>
                  <div className="mp-res-detail">Average from {ratings.data.count} rating{ratings.data.count > 1 ? 's' : ''}</div>
                  <div style={{ color: '#c9962b', letterSpacing: 2 }}>{'★'.repeat(Math.round(ratings.data.average))}</div>
                </div>
              </div>
            )}
            {ratings.data?.count === 0 && <p className="mp-sub">No ratings yet. Be the first to rate this book.</p>}

            {ratings.data?.items.map((r) => (
              <div key={r.id} className="mp-review">
                <div className="mp-review-avatar">{(r.memberName || '?')[0].toUpperCase()}</div>
                <div>
                  <strong>{r.memberName}</strong>
                  <span className="muted small"> · {formatDate(r.createdAt)}</span>
                  <div style={{ color: '#c9962b', letterSpacing: 1 }}>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</div>
                  {r.comment && <p>{r.comment}</p>}
                </div>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
