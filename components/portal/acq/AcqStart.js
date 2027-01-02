'use client';

// Acquisitions overview: what needs the officer's attention right now.
// Nothing pending and no orders yet: a short start hint.
// Pending suggestions: a list of them, each with a link to the Suggestions page.
import Link from 'next/link';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { Section } from '@/components/portal/ui';
import EmptyState from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/utils/format';

const EVENTS = ['order:changed', 'catalogue:changed'];

export default function AcqStart() {
  const actor = authService.getSession();
  const data = useLoader(async () => {
    const [suggestions, orders] = await Promise.all([
      acquisitionService.listSuggestions(actor),
      acquisitionService.listOrders(actor),
    ]);
    return {
      pending: suggestions.filter((s) => s.state === 'suggested'),
      orderCount: orders.length,
    };
  }, EVENTS);

  if (data.error) return <p className="error">{data.error}</p>;
  if (!data.data) return null;

  const { pending, orderCount } = data.data;

  if (pending.length === 0 && orderCount === 0) {
    return (
      <EmptyState
        icon="🧾"
        title="Start with suggestions"
        text="Review new suggestions, then raise purchase orders from the Suggestions page."
      />
    );
  }

  if (pending.length === 0) return null;

  return (
    <Section title="Waiting for review" hint="New suggestions from members. Accept or reject them on the Suggestions page.">
      {pending.map((s) => (
        <div key={s.id} className="loan-item">
          <b>{s.title}</b> · {s.author}
          <br />
          <span className="small muted">
            Suggested by {s.suggestedByName || 'a member'} on {formatDate(s.createdAt)}
          </span>
          <div className="row-actions">
            <Link href="/portal/acquisitions/suggestions" className="btn btn-secondary btn-small">
              Review on Suggestions page
            </Link>
          </div>
        </div>
      ))}
    </Section>
  );
}
