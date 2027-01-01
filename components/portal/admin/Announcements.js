'use client';

// Announcements (FR-A11). Shown on every member dashboard until the chosen date.
import { useState } from 'react';
import { announcementService } from '@/lib/services/announcement-service';
import { authService } from '@/lib/services/auth-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { Section, NoRows } from '@/components/portal/ui';
import { formatDate } from '@/lib/utils/format';

export default function Announcements() {
  const actor = authService.getSession();
  const notices = useLoader(() => announcementService.listActive(actor));
  const [text, setText] = useState('');
  const [until, setUntil] = useState('');
  const { notice, run } = useNotice();

  return (
    <>
      <Section title="New announcement" hint="Members see it on their dashboard until the last day you choose.">
        <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => announcementService.create(actor, { text, until }), 'Announcement posted.', () => { setText(''); notices.reload(); }); }}>
          <div className="field field-wide"><label>Notice</label><input className="input" value={text} onChange={(e) => setText(e.target.value)} required /></div>
          <div className="field"><label>Show until</label><input className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required /></div>
          <button className="btn" type="submit">Post</button>
        </form>
        <NoticeBar notice={notice} />
      </Section>
      <Section title="Showing now">
        {notices.data?.length === 0 && <NoRows />}
        {notices.data?.map((n) => (
          <div key={n.id} className="toolbar">
            <span>{n.text} <span className="muted small">until {formatDate(n.until)}</span></span>
            <button className="btn btn-secondary btn-small" onClick={() => run(() => announcementService.remove(actor, n.id), 'Removed.', () => notices.reload())}>Remove</button>
          </div>
        ))}
      </Section>
    </>
  );
}
