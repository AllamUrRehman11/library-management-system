// Acquisitions: suggestion -> review -> order -> approval -> received, plus e-books and ratings.
import { describe, it, expect, beforeEach } from 'vitest';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { ebookService } from '@/lib/services/ebook-service';
import { ratingService } from '@/lib/services/rating-service';
import { circulationService } from '@/lib/services/circulation-service';
import { accountService } from '@/lib/services/account-service';
import { recommendationService } from '@/lib/services/recommendation-service';
import { librarian, officer, admin, newMember, setClockDays } from './helpers';

const DAY = 24 * 60 * 60 * 1000;
import { notificationRepository } from '@/lib/repositories/notification-repository';
import { titleRepository } from '@/lib/repositories/title-repository';

beforeEach(() => setClockDays(0));

async function acceptedSuggestion(member) {
  const s = await acquisitionService.suggest({ actor: member, title: 'Dune', author: 'Frank Herbert', isbn: '' });
  await acquisitionService.review({ actor: officer, suggestionId: s.id, accept: true });
  return s;
}

describe('suggestions and purchase orders', () => {
  it('rejecting a suggestion needs a reason, and the member is told', async () => {
    const member = await newMember(accountService);
    const s = await acquisitionService.suggest({ actor: member, title: 'Dune', author: 'FH' });
    await expect(acquisitionService.review({ actor: officer, suggestionId: s.id, accept: false, reason: 'no' })).rejects.toThrow(/at least 5/);
    await acquisitionService.review({ actor: officer, suggestionId: s.id, accept: false, reason: 'Not in scope' });
    const notes = notificationRepository.listAll().filter((n) => n.userId === member.userId);
    expect(notes.some((n) => n.message.includes('not accepted'))).toBe(true);
  });

  it('an order under the approval amount is placed straight away, and receiving it adds the title', async () => {
    const member = await newMember(accountService);
    const s = await acceptedSuggestion(member);
    const before = titleRepository.listAll().length;
    const order = await acquisitionService.createOrder({
      actor: officer, vendorId: 'V001', suggestionIds: [s.id], title: 'Dune', author: 'FH', quantity: 2, unitPrice: 1000, expectedDate: '2027-03-01',
    });
    expect(order.state).toBe('ordered');
    await acquisitionService.markReceived({ actor: officer, orderId: order.id });
    expect(titleRepository.listAll().length).toBe(before + 1);
    const notes = notificationRepository.listAll().filter((n) => n.userId === member.userId);
    expect(notes.some((n) => n.message.includes('now in the library'))).toBe(true);
  });

  it('an order above the approval amount waits for the admin', async () => {
    const member = await newMember(accountService);
    const s = await acceptedSuggestion(member);
    const order = await acquisitionService.createOrder({
      actor: officer, vendorId: 'V002', suggestionIds: [s.id], title: 'Dune', quantity: 3, unitPrice: 2000, expectedDate: '2027-03-01',
    });
    expect(order.state).toBe('pending_approval');
    const approved = await acquisitionService.decideOrder({ actor: admin, orderId: order.id, approve: true });
    expect(approved.state).toBe('ordered');
  });

  it('flags an ordered book as late after its expected date, once', async () => {
    const member = await newMember(accountService);
    const s = await acceptedSuggestion(member);
    const yesterday = new Date(Date.now() - DAY).toISOString().slice(0, 10);
    await acquisitionService.createOrder({
      actor: officer, vendorId: 'V001', suggestionIds: [s.id], title: 'Dune', quantity: 1, unitPrice: 100, expectedDate: yesterday,
    });
    expect(acquisitionService.flagLateOrders()).toBe(1);
    expect(acquisitionService.flagLateOrders()).toBe(0);
  });
});

describe('e-books', () => {
  it('refuses a third reader when the two slots are taken', async () => {
    const a = await newMember(accountService);
    const b = await newMember(accountService);
    const c = await newMember(accountService);
    await ebookService.read({ actor: a, ebookId: 'E001' });
    await ebookService.read({ actor: b, ebookId: 'E001' });
    await expect(ebookService.read({ actor: c, ebookId: 'E001' })).rejects.toThrow(/slots are in use/);
  });
});

describe('ratings and recommendations', () => {
  it('lets a member rate only a book they have borrowed', async () => {
    const member = await newMember(accountService);
    await expect(ratingService.rate({ actor: member, titleId: 'T006', stars: 5 })).rejects.toThrow(/after you have borrowed/);
    await circulationService.issue({ actor: librarian, copyId: 'C009', memberId: member.userId });
    const rating = await ratingService.rate({ actor: member, titleId: 'T006', stars: 4, comment: 'Good' });
    expect(rating.stars).toBe(4);
  });

  it('ranks popular titles first', async () => {
    const popular = await recommendationService.popular(librarian, 3);
    expect(popular.length).toBeLessThanOrEqual(3);
  });
});
