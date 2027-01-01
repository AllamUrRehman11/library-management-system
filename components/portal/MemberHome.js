'use client';

// Member home: a greeting, the library notices, and the shelf of books.
import { announcementService } from '@/lib/services/announcement-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import CatalogueView from '@/components/catalogue/CatalogueView';
import { formatDate } from '@/lib/utils/format';

export default function MemberHome() {
  const actor = authService.getSession();
  const notices = useLoader(() => announcementService.listActive(actor));
  const firstName = (actor?.fullName ?? '').split(' ')[0];

  return (
    <>
      <section className="welcome">
        <h2>Hello{firstName ? `, ${firstName}` : ''}</h2>
        <p className="muted">Search the shelf, open a book to see its copies, or reserve one that is out.</p>
      </section>

      {notices.data?.length > 0 && (
        <div className="box" style={{ marginBottom: 12 }}>
          <h3>Library notices</h3>
          {notices.data.map((n) => (
            <p key={n.id} className="small">📢 {n.text} <span className="muted">until {formatDate(n.until)}</span></p>
          ))}
        </div>
      )}

      <CatalogueView role="member" />
    </>
  );
}
