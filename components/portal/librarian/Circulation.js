'use client';

// Circulation desk (FR-L4 to FR-L6, FR-L9), laid out as the desk prototype.
// Three modes: Issue, Return, Renew. The scanner shows the chosen copy. The checklist shows every rule
// with pass or fail before anything is saved. Each action runs through the circulation service.
import { useEffect, useState } from 'react';
import { circulationService } from '@/lib/services/circulation-service';
import { accountService } from '@/lib/services/account-service';
import { clockService } from '@/lib/services/clock-service';
import { authService } from '@/lib/services/auth-service';
import { rulesService } from '@/lib/services/rules-service';
import { fineService } from '@/lib/services/fine-service';
import { useLoader } from '@/lib/hooks/useLoader';
import { useNotice, NoticeBar } from '@/lib/hooks/useNotice';
import { formatDate, money } from '@/lib/utils/format';

const DESK_EVENTS = ['loan:changed', 'reservation:changed', 'clock:changed'];
const MODES = ['Issue', 'Return', 'Renew'];
const TRAY_HINT = {
  Issue: 'Pick a book to issue',
  Return: 'Pick the returned book',
  Renew: 'Pick the book to renew',
};

export default function Circulation() {
  const actor = authService.getSession();
  const [mode, setMode] = useState('Issue');
  const [memberId, setMemberId] = useState('');
  const [copyId, setCopyId] = useState('');
  const [condition, setCondition] = useState('Good');
  const [paper, setPaper] = useState(null); // { stamp, lines } for the receipt printer
  const [checks, setChecks] = useState([]);
  const [checkError, setCheckError] = useState('');
  const { notice, run, setNotice } = useNotice();
  const [memberQuery, setMemberQuery] = useState(''); // text typed in the member search box
  const [memberOpen, setMemberOpen] = useState(false); // whether the matches dropdown is showing
  const [trayQuery, setTrayQuery] = useState(''); // text typed in the book tray search box

  const members = useLoader(() => accountService.listMembers(actor));
  const copies = useLoader(() => circulationService.listDeskCopies(actor), DESK_EVENTS);
  const rules = useLoader(() => rulesService.getRules(actor));
  const [owed, setOwed] = useState(0);

  // The member card shows how much the chosen member still owes. Reloads after each desk action.
  useEffect(() => {
    let active = true;
    if (!memberId) return undefined;
    fineService
      .listForMember(actor, memberId)
      .then((list) => { if (active) setOwed(list.reduce((sum, f) => sum + (f.owed ?? 0), 0)); })
      .catch(() => {});
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId, copies.data]);

  const copy = copies.data?.find((c) => c.id === copyId) ?? null;
  const member = members.data?.find((m) => m.id === memberId) ?? null;
  const tray = (copies.data ?? []).filter((c) =>
    mode === 'Issue' ? c.status === 'available' || c.status === 'held' : c.status === 'on_loan'
  );

  // Members whose name or username contains the typed text (first 8 shown in the dropdown).
  const memberMatches = (members.data ?? [])
    .filter((m) => {
      const q = memberQuery.trim().toLowerCase();
      return !q || m.fullName.toLowerCase().includes(q) || m.username.toLowerCase().includes(q);
    })
    .slice(0, 8);

  // Books in the tray whose title, author or barcode contains the typed text.
  const trayShown = tray.filter((c) => {
    const q = trayQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.titleName ?? '').toLowerCase().includes(q) ||
      (c.author ?? '').toLowerCase().includes(q) ||
      (c.barcode ?? '').toLowerCase().includes(q)
    );
  });

  // Checklist: recalculated whenever the choice or the desk data changes. Nothing is saved here.
  useEffect(() => {
    let active = true;
    setCheckError('');
    async function load() {
      try {
        if (!copy) return setChecks([]);
        if (mode === 'Issue') {
          if (!memberId) return setChecks([]);
          const rows = await circulationService.previewIssue({ actor, copyId, memberId });
          if (active) setChecks(rows.map((r) => ({ text: r.ok ? r.label : r.reason || r.label, ok: r.ok })));
        } else if (mode === 'Return') {
          const r = await circulationService.previewReturn({ actor, copyId });
          if (!active || !r) return;
          setChecks([
            { text: 'Copy is on loan', ok: true },
            {
              text: r.amount > 0 ? `Returned ${r.daysLate} days late. Fine PKR ${r.amount}.` : 'Returned on time. No fine.',
              ok: true,
            },
          ]);
        } else if (copy.loan) {
          const rows = await circulationService.previewRenew({ actor, loanId: copy.loan.id });
          // Renew rules come back as { label, ok }; the checklist reads { text, ok }.
          if (active) setChecks(rows.map((r) => ({ text: r.label, ok: r.ok })));
        }
      } catch (err) {
        if (active) setCheckError(err.message);
      }
    }
    load();
    return () => { active = false; };
    // copy is derived from copies.data and copyId, so those two drive the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, memberId, copyId, copies.data]);

  function resetChoice() {
    setCopyId('');
    setChecks([]);
    setNotice(null);
  }

  function switchMode(next) {
    setMode(next);
    setMemberId('');
    setMemberQuery('');
    setCopyId('');
    setPaper(null);
    setChecks([]);
    setNotice(null);
  }

  const allPass = checks.length > 0 && checks.every((c) => c.ok);
  const canGo =
    !!copy &&
    (mode === 'Issue' ? !!memberId && allPass : mode === 'Return' ? copy.status === 'on_loan' : allPass);

  async function go() {
    if (mode === 'Issue') {
      const result = await run(
        () => circulationService.issue({ actor, copyId, memberId }),
        (r) => `Issued "${r.title}".`
      );
      if (result) {
        setPaper({ stamp: 'ISSUED', lines: [member?.fullName, result.title, `Due ${formatDate(result.loan.dueAt)}`] });
        resetChoice();
      }
    } else if (mode === 'Return') {
      const result = await run(
        () => circulationService.returnCopy({ actor, copyId, condition }),
        (r) => (r.fine ? `Returned. Fine PKR ${r.fine.amount}.` : 'Returned on time.')
      );
      if (result) {
        setPaper({
          stamp: 'RETURNED',
          lines: [copy.loan?.memberName, copy.titleName, result.fine ? `Fine ${money(result.fine.amount)}` : 'No fine'],
        });
        resetChoice();
      }
    } else {
      const result = await run(
        () => circulationService.renew({ actor, loanId: copy.loan.id }),
        'Renewed. The new due date is set.'
      );
      if (result) {
        setPaper({ stamp: 'RENEWED', lines: [copy.loan.memberName, copy.titleName, `New due ${formatDate(result.dueAt)}`] });
        resetChoice();
      }
    }
  }

  // Lost and damaged copies get a receipt too, so the desk shows what happened even after the scanner resets.
  async function markLost() {
    const title = copy?.titleName;
    const barcode = copy?.barcode;
    const result = await run(
      () => circulationService.markLost({ actor, copyId }),
      (r) => (r.fine ? `Marked lost. Charged ${money(r.fine.amount)} (book price plus processing fee).` : 'Marked lost.')
    );
    if (result) {
      setPaper({
        stamp: 'LOST',
        lines: [title, barcode, result.fine ? `Charged ${money(result.fine.amount)}` : 'No charge'],
      });
      resetChoice();
    }
  }

  async function markDamaged() {
    const title = copy?.titleName;
    const barcode = copy?.barcode;
    const result = await run(
      () => circulationService.markDamaged({ actor, copyId }),
      'Marked damaged. It stays off the shelf until repaired.'
    );
    if (result) {
      setPaper({ stamp: 'DAMAGED', lines: [title, barcode, 'Off the shelf until repaired'] });
      resetChoice();
    }
  }

  async function advanceClock() {
    await run(() => clockService.advanceDays(5), 'Moved the demo date forward 5 days.');
  }

  const undoLabel = circulationService.peekUndo();
  const step = [
    mode !== 'Issue' || !!memberId,
    !!copyId,
    checks.length > 0,
    !!paper,
  ];

  return (
    <>
      <div className="desk-head">
        <div className="desk-title">
          <h1>Circulation Desk</h1>
          <p>Librarian Portal</p>
        </div>
        <div className="tabs" role="tablist" aria-label="Desk mode">
          {MODES.map((name) => (
            <button key={name} type="button" role="tab" aria-selected={mode === name} className={mode === name ? 'on' : ''} onClick={() => switchMode(name)}>
              {name}
            </button>
          ))}
        </div>
        <div className="date-pill">
          Demo date <b>{formatDate(clockService.now())}</b>
          <button type="button" className="btn-secondary btn-small" onClick={advanceClock}>+5 days</button>
        </div>
      </div>

      <div className="steps" aria-label="Steps">
        {['Member', 'Scan', 'Checks', 'Receipt'].map((label, i) => (
          <span key={label} className={step[i] ? 'on' : ''}>{label}</span>
        ))}
      </div>

      <div className={mode === 'Issue' ? 'desk' : 'desk desk-no-members'}>
        {mode === 'Issue' && (
          <section className="panel desk-side" aria-label="Members">
            <h3>Members</h3>
            {members.error && <p className="error">{members.error}</p>}
            {members.data?.length === 0 && <p className="muted small">No members yet.</p>}
            <div className="member-search">
              <input
                className="input"
                type="search"
                placeholder="Type a member's name or username"
                aria-label="Search members"
                autoComplete="off"
                value={memberQuery}
                onChange={(e) => { setMemberQuery(e.target.value); setMemberOpen(true); }}
                onFocus={() => setMemberOpen(true)}
                onBlur={() => setMemberOpen(false)}
              />
              {memberOpen && (
                <div className="member-results" role="listbox" aria-label="Matching members">
                  {memberMatches.length === 0 && <p className="muted small">No member matches.</p>}
                  {memberMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="option"
                      aria-selected={m.id === memberId}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setMemberId(m.id);
                        setMemberQuery(m.fullName);
                        setMemberOpen(false);
                        setNotice(null);
                      }}
                    >
                      <span>{m.fullName}</span>
                      <small>{m.username}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {member && <p className="small muted">Selected: {member.fullName}</p>}
          </section>
        )}

        <section>
          <div className="scanner" aria-live="polite">
            {copy ? (
              <div className="scan-card">
                <h2>{copy.titleName}</h2>
                <p>
                  {copy.status === 'on_loan' && copy.loan
                    ? `On loan to ${copy.loan.memberName}, due ${formatDate(copy.loan.dueAt)}`
                    : copy.heldFor
                      ? `Held for ${copy.heldFor}`
                      : 'On the shelf'}
                </p>
                <div className="barcode">*{copy.barcode}*</div>
                <p className="small">{copy.barcode}</p>
              </div>
            ) : (
              <p className="idle">Scanner ready. Pick a book from the tray.</p>
            )}
          </div>

          {mode === 'Issue' && member && (
            <div className="member-card">
              <div className="scan-card">
                <h2>{member.fullName}</h2>
                <p>
                  {rules.data?.memberTypes.find((t) => t.id === member.memberType)?.label ?? 'Member'} · limit{' '}
                  {rules.data?.memberTypes.find((t) => t.id === member.memberType)?.borrowLimit ?? '-'} · fines {money(owed)}
                </p>
                <div className="barcode">*{member.username.toUpperCase()}*</div>
              </div>
            </div>
          )}
          {mode !== 'Issue' && copy?.loan && (
            <div className="member-card">
              <div className="scan-card">
                <h2>{copy.loan.memberName}</h2>
                <p className="small">Renewals used: {copy.loan.renewals}</p>
              </div>
            </div>
          )}

          {copy && (
            <div className="scanner-foot">
              {mode !== 'Return' && <button type="button" className="btn-secondary btn-small" onClick={markLost}>Mark lost</button>}
              <button type="button" className="btn-secondary btn-small" onClick={markDamaged}>Mark damaged</button>
            </div>
          )}
          <NoticeBar notice={notice} />
        </section>

        <section className="panel">
          <h3>Checks</h3>
          {checkError && <p className="error">{checkError}</p>}
          <div className="checks">
            {checks.length === 0 && <p className="empty-line">Pick a member and a book to see the checks.</p>}
            {checks.map((row, i) => (
              <p key={i} style={{ animationDelay: `${0.2 + i * 0.25}s` }}>{row.ok ? '✅' : '❌'} {row.text}</p>
            ))}
          </div>

          {mode === 'Return' && (
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="condition">Condition on return</label>
              <select id="condition" className="input" value={condition} onChange={(e) => setCondition(e.target.value)}>
                <option>Good</option>
                <option>Damaged</option>
              </select>
            </div>
          )}

          <button type="button" className="btn go-btn" disabled={!canGo} onClick={go}>
            {mode} book
          </button>

          <div className="paper-slot" />
          <div className="paper">
            {paper && (
              <div className="receipt">
                <b>THE MODERN ARCHIVE</b>
                <br />
                {formatDate(clockService.now())}
                <hr />
                {paper.lines.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
                <span className="stamp ok">{paper.stamp}</span>
                <div className="row-actions no-print">
                  <button type="button" className="btn-secondary btn-small" onClick={() => window.print()}>Print slip</button>
                </div>
              </div>
            )}
          </div>
          {undoLabel && (
            <div className="row-actions">
              <span className="muted small">Last: {undoLabel}</span>
              <button type="button" className="btn-secondary btn-small" onClick={() => run(() => circulationService.undoLast({ actor }), 'Last action undone.', () => setPaper(null))}>
                Undo
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="box tray">
        <div className="tray-head">
          <h3>{TRAY_HINT[mode]}</h3>
          <input
            className="input tray-search"
            type="search"
            placeholder="Search title, author or barcode"
            aria-label="Search books"
            value={trayQuery}
            onChange={(e) => setTrayQuery(e.target.value)}
          />
        </div>
        {copies.error && <p className="error">{copies.error}</p>}
        <div className="copies-tray">
          {tray.length === 0 && <p className="empty-line">No books to {mode.toLowerCase()} right now.</p>}
          {tray.length > 0 && trayShown.length === 0 && <p className="empty-line">No book matches "{trayQuery}".</p>}
          {trayShown.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`copy-btn${c.id === copyId ? ' on' : ''}`}
              style={{ '--k': c.coverColor }}
              onClick={() => { setCopyId(c.id); setPaper(null); setNotice(null); }}
            >
              <span className="copy-title">{c.titleName}</span>
              <small>{c.barcode}</small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
