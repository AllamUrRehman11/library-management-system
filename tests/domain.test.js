// Unit tests for the pattern building blocks: State, Strategy, Decorator, Factory, ISBN rules, CSV.
import { describe, it, expect } from 'vitest';
import { loanStates, copyStates } from '@/lib/domain/state-machine';
import { PerDayFineStrategy, fineStrategyFor } from '@/lib/domain/fine-strategies';
import { BookPriceCharge, ProcessingFeeDecorator, lostBookCharge } from '@/lib/domain/charges';
import { createAccount, createCatalogueItem } from '@/lib/domain/factories';
import { isValidIsbn13 } from '@/lib/services/catalogue-admin-service';
import { toCsv } from '@/lib/services/reports-service';
import { PopularityRanking, categoryRanking } from '@/lib/domain/ranking-strategies';
import rules from '@/data/seed/rules.json';

describe('State pattern: lifecycle tables', () => {
  it('allows a loan to be returned or lost, and nothing after that', () => {
    expect(loanStates.canMove('active', 'returned')).toBe(true);
    expect(loanStates.canMove('active', 'lost')).toBe(true);
    expect(loanStates.canMove('returned', 'active')).toBe(false);
    expect(() => loanStates.assertMove('lost', 'active')).toThrow(/cannot become/);
  });

  it('keeps a copy off the shelf while it is damaged', () => {
    expect(copyStates.canMove('damaged', 'on_loan')).toBe(false);
    expect(copyStates.canMove('damaged', 'available')).toBe(true);
    expect(copyStates.canMove('lost', 'available')).toBe(false);
  });
});

describe('Strategy pattern: fine rules per member type', () => {
  it('charges nothing inside the grace days', () => {
    const fine = new PerDayFineStrategy({ ratePerDay: 10, graceDays: 1, cap: 1000 });
    expect(fine.calculate(1).amount).toBe(0);
  });

  it('charges the rate for each chargeable day', () => {
    const fine = new PerDayFineStrategy({ ratePerDay: 10, graceDays: 1, cap: 1000 });
    expect(fine.calculate(6)).toMatchObject({ chargeableDays: 5, amount: 50, capped: false });
  });

  it('never goes above the cap', () => {
    const fine = new PerDayFineStrategy({ ratePerDay: 20, graceDays: 0, cap: 100 });
    expect(fine.calculate(30)).toMatchObject({ amount: 100, capped: true });
  });

  it('uses each member type its own rate', () => {
    const guest = rules.memberTypes.find((t) => t.id === 'guest');
    const faculty = rules.memberTypes.find((t) => t.id === 'faculty');
    expect(fineStrategyFor(guest, rules.library).calculate(4).amount).toBeGreaterThan(
      fineStrategyFor(faculty, rules.library).calculate(4).amount
    );
  });
});

describe('Decorator pattern: lost book charge', () => {
  it('adds the processing fee on top of the book price', () => {
    const charge = lostBookCharge({ price: 1850 }, rules.library);
    expect(charge.total()).toBe(1850 + rules.library.lostProcessingFee);
    expect(charge.lines().map((l) => l.label)).toEqual(['Book price', 'Processing fee']);
  });

  it('can stack more wrappers without changing the base charge', () => {
    const base = new BookPriceCharge(100);
    expect(new ProcessingFeeDecorator(new ProcessingFeeDecorator(base, 5), 7).total()).toBe(112);
    expect(base.total()).toBe(100);
  });
});

describe('Factory pattern: creating records by type', () => {
  it('refuses a member with an unknown member type', () => {
    expect(() =>
      createAccount({ fullName: 'A B', username: 'ab', password: 'secret1', role: 'member', memberType: 'alien' }, ['student'])
    ).toThrow(/member type/);
  });

  it('refuses a short password', () => {
    expect(() => createAccount({ fullName: 'A', username: 'a', password: '123', role: 'librarian' }, [])).toThrow(/6 characters/);
  });

  it('makes a print title with the right number of copies', () => {
    const item = createCatalogueItem({ kind: 'print', title: 'X', author: 'Y', copies: 3, price: 500 }, rules.library);
    expect(item.copies).toHaveLength(3);
    expect(item.title.format).toBe('print');
    expect(item.copies.every((c) => c.status === 'available')).toBe(true);
  });

  it('makes a digital title with an e-book resource and no copies', () => {
    const item = createCatalogueItem({ kind: 'digital', title: 'X', author: 'Y' }, rules.library);
    expect(item.copies).toHaveLength(0);
    expect(item.ebook.readerLimit).toBe(rules.library.ebookReaderLimit);
  });
});

describe('ISBN-13 check for import', () => {
  it('accepts a correct ISBN-13 and rejects a wrong check digit', () => {
    expect(isValidIsbn13('978-0-306-40615-7')).toBe(true);
    expect(isValidIsbn13('978-0-306-40615-8')).toBe(false);
    expect(isValidIsbn13('12345')).toBe(false);
  });
});

describe('Reports: CSV and ranking strategies', () => {
  it('quotes values that contain commas and quotes', () => {
    const csv = toCsv([{ a: 'x, y', b: 'say "hi"' }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]);
    expect(csv).toBe('A,B\n"x, y","say ""hi"""');
  });

  it('ranks by loan count, and by category first when asked', () => {
    const titles = [
      { id: 'a', categoryId: 'c1' },
      { id: 'b', categoryId: 'c2' },
    ];
    const counts = new Map([['a', 1], ['b', 9]]);
    expect(PopularityRanking.rank(titles, counts)[0].id).toBe('b');
    expect(categoryRanking('c1').rank(titles, counts)[0].id).toBe('a');
  });
});
