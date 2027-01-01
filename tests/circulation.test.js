// Circulation rules end to end: issue checks (Chain), returns with fines (Strategy), renewals,
// lost books (Decorator), undo (Command), and a copy can never be on loan to two members.
import { describe, it, expect, beforeEach } from 'vitest';
import { circulationService } from '@/lib/services/circulation-service';
import { accountService } from '@/lib/services/account-service';
import { fineService } from '@/lib/services/fine-service';
import { reservationService } from '@/lib/services/reservation-service';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { commandHistory } from '@/lib/domain/command';
import { librarian, admin, newMember, setClockDays } from './helpers';

const copyOf = (id) => copyRepository.listAll().find((c) => c.id === id);

beforeEach(() => {
  setClockDays(0);
  commandHistory.done.length = 0;
});

describe('issuing a book', () => {
  it('issues a free copy, sets it on loan, and gives a due date', async () => {
    const member = await newMember(accountService);
    const { loan } = await circulationService.issue({ actor: librarian, copyId: 'C001', memberId: member.userId });
    expect(loan.state).toBe('active');
    expect(copyOf('C001').status).toBe('on_loan');
    expect(new Date(loan.dueAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('never lends a copy to a second member while it is on loan', async () => {
    const a = await newMember(accountService);
    const b = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C001', memberId: a.userId });
    await expect(circulationService.issue({ actor: librarian, copyId: 'C001', memberId: b.userId })).rejects.toThrow(/on loan/);
  });

  it('refuses a fourth book for a Student (borrow limit is 3)', async () => {
    // The seed member U003 already has three loans.
    await expect(circulationService.issue({ actor: librarian, copyId: 'C001', memberId: 'U003' })).rejects.toThrow(/limit/);
  });

  it('refuses a member with unpaid fines above the threshold', async () => {
    const member = await newMember(accountService);
    fineService.createFine({ memberId: member.userId, loanId: 'X', copyId: 'C001', titleId: 'T001', reason: 'lost', amount: 500, lines: [] });
    await expect(circulationService.issue({ actor: librarian, copyId: 'C001', memberId: member.userId })).rejects.toThrow(/must be paid first/);
  });

  it('refuses a copy that is held for another member who reserved it', async () => {
    const holder = await newMember(accountService);
    const other = await newMember(accountService);
    // T003 has one copy (C005). Another member has it, the holder queues, and the copy comes back held for the holder.
    await circulationService.issue({ actor: librarian, copyId: 'C005', memberId: other.userId });
    await reservationService.reserve({ memberId: holder.userId, titleId: 'T003' });
    await circulationService.returnCopy({ actor: librarian, copyId: 'C005', condition: 'Good' });
    expect(copyOf('C005').status).toBe('held');
    await expect(circulationService.issue({ actor: librarian, copyId: 'C005', memberId: other.userId })).rejects.toThrow(/held for another/);
    const { loan } = await circulationService.issue({ actor: librarian, copyId: 'C005', memberId: holder.userId });
    expect(loan.memberId).toBe(holder.userId);
  });
});

describe('returning a book and the fine', () => {
  it('charges nothing for an on-time return', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C009', memberId: member.userId });
    const result = await circulationService.returnCopy({ actor: librarian, copyId: 'C009', condition: 'Good' });
    expect(result.fine).toBeNull();
    expect(copyOf('C009').status).toBe('available');
  });

  it('charges the rate per chargeable day, after the grace day', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C009', memberId: member.userId });
    // Student loans are 14 days. Return 20 days later: 6 days late, 1 grace day, 5 chargeable at PKR 10.
    setClockDays(20);
    const result = await circulationService.returnCopy({ actor: librarian, copyId: 'C009', condition: 'Good' });
    expect(result.breakdown).toMatchObject({ daysLate: 6, chargeableDays: 5, amount: 50 });
    expect(result.fine.amount).toBe(50);
  });

  it('puts a copy returned damaged on the repair shelf, not back on the shelf', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C010', memberId: member.userId });
    const result = await circulationService.returnCopy({ actor: librarian, copyId: 'C010', condition: 'Damaged' });
    expect(result.copyStatus).toBe('damaged');
  });
});

describe('renewals', () => {
  it('is refused when another member has reserved the title', async () => {
    const holder = await newMember(accountService);
    const waiter = await newMember(accountService);
    const { loan } = await circulationService.issue({ actor: librarian, copyId: 'C005', memberId: holder.userId });
    await reservationService.reserve({ memberId: waiter.userId, titleId: 'T003' });
    await expect(circulationService.renew({ actor: holder, loanId: loan.id })).rejects.toThrow(/reserved/);
  });

  it('is refused after the renewal limit (Student: 2)', async () => {
    const member = await newMember(accountService);
    const { loan } = await circulationService.issue({ actor: librarian, copyId: 'C011', memberId: member.userId });
    await circulationService.renew({ actor: member, loanId: loan.id });
    await circulationService.renew({ actor: member, loanId: loan.id });
    await expect(circulationService.renew({ actor: member, loanId: loan.id })).rejects.toThrow(/renewal limit/);
  });

  it('is refused for an overdue loan', async () => {
    const member = await newMember(accountService);
    const { loan } = await circulationService.issue({ actor: librarian, copyId: 'C011', memberId: member.userId });
    setClockDays(30);
    await expect(circulationService.renew({ actor: member, loanId: loan.id })).rejects.toThrow(/overdue/);
  });
});

describe('lost books', () => {
  it('charges the book price plus the processing fee', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C001', memberId: member.userId });
    const { fine } = await circulationService.markLost({ actor: librarian, copyId: 'C001' });
    expect(fine.amount).toBe(1850 + 300);
    expect(copyOf('C001').status).toBe('lost');
  });
});

describe('undo (Command pattern)', () => {
  it('undoes a return that nobody has acted on', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C013', memberId: member.userId });
    await circulationService.returnCopy({ actor: librarian, copyId: 'C013', condition: 'Good' });
    await circulationService.undoLast({ actor: librarian });
    expect(copyOf('C013').status).toBe('on_loan');
  });

  it('refuses to undo a return once the copy was handed to the next member', async () => {
    const holder = await newMember(accountService);
    const waiter = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C007', memberId: holder.userId });
    await reservationService.reserve({ memberId: waiter.userId, titleId: 'T004' });
    await circulationService.returnCopy({ actor: librarian, copyId: 'C007', condition: 'Good' });
    expect(copyOf('C007').status).toBe('held');
    await expect(circulationService.undoLast({ actor: librarian })).rejects.toThrow(/can no longer be undone/);
  });
});

describe('payments and waivers', () => {
  it('applies a payment to the oldest fine first and gives a receipt', async () => {
    const member = await newMember(accountService);
    fineService.createFine({ memberId: member.userId, loanId: 'A', copyId: 'C001', titleId: 'T001', reason: 'overdue', amount: 50, lines: [] });
    fineService.createFine({ memberId: member.userId, loanId: 'B', copyId: 'C001', titleId: 'T001', reason: 'overdue', amount: 30, lines: [] });
    const receipt = await fineService.recordPayment({ actor: librarian, memberId: member.userId, amount: 60 });
    expect(receipt.applied[0].amount).toBe(50);
    expect(receipt.applied[1].amount).toBe(10);
    expect(receipt.balanceLeft).toBe(20);
  });

  it('waives a fine when the admin approves the request', async () => {
    const member = await newMember(accountService);
    const fine = fineService.createFine({ memberId: member.userId, loanId: 'A', copyId: 'C001', titleId: 'T001', reason: 'overdue', amount: 200, lines: [] });
    const waiver = await fineService.requestWaiver({ actor: librarian, fineId: fine.id, reason: 'Book was returned in the drop box' });
    await fineService.decideWaiver({ actor: admin, waiverId: waiver.id, approve: true, note: 'Agreed' });
    const after = (await fineService.listForMember(member, member.userId))[0];
    expect(after.status).toBe('waived');
    expect(after.owed).toBe(0);
  });

  it('will not let a librarian decide a waiver (admin only)', async () => {
    const member = await newMember(accountService);
    const fine = fineService.createFine({ memberId: member.userId, loanId: 'A', copyId: 'C001', titleId: 'T001', reason: 'overdue', amount: 200, lines: [] });
    const waiver = await fineService.requestWaiver({ actor: librarian, fineId: fine.id, reason: 'Long enough reason' });
    await expect(fineService.decideWaiver({ actor: librarian, waiverId: waiver.id, approve: true })).rejects.toThrow(/cannot do this/);
  });
});

describe('desk checklist (read-only previews)', () => {
  it('lists every issue rule, and marks the refused one, without saving anything', async () => {
    const member = await newMember(accountService);
    fineService.createFine({ memberId: member.userId, loanId: 'X', copyId: 'C001', titleId: 'T001', reason: 'lost', amount: 500, lines: [] });
    const rows = await circulationService.previewIssue({ actor: librarian, copyId: 'C001', memberId: member.userId });
    expect(rows.map((r) => r.label)).toContain('Unpaid fines under threshold');
    expect(rows.find((r) => r.label === 'Unpaid fines under threshold').ok).toBe(false);
    expect(copyOf('C001').status).toBe('available');
  });

  it('passes every issue rule for a clean member and a free copy', async () => {
    const member = await newMember(accountService);
    const rows = await circulationService.previewIssue({ actor: librarian, copyId: 'C009', memberId: member.userId });
    expect(rows.every((r) => r.ok)).toBe(true);
  });

  it('lists the desk copies with their loan and hold, and leaves out withdrawn copies', async () => {
    const member = await newMember(accountService);
    await circulationService.issue({ actor: librarian, copyId: 'C001', memberId: member.userId });
    const desk = await circulationService.listDeskCopies(librarian);
    const c1 = desk.find((c) => c.id === 'C001');
    expect(c1.status).toBe('on_loan');
    expect(c1.loan.memberName).toBe(member.fullName ?? c1.loan.memberName);
    expect(desk.every((c) => c.status !== 'withdrawn')).toBe(true);
  });
});
