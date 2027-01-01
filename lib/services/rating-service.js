// Rating service: members rate books they have borrowed, and everyone can read the ratings (FR-S11).
// Only a member who has borrowed the title may rate it, and each member has one rating per title.
import { ratingRepository } from '@/lib/repositories/rating-repository';
import { loanRepository } from '@/lib/repositories/loan-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { clockService } from '@/lib/services/clock-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

export const ratingService = {
  /** Saves or updates the member's rating for a title they have borrowed. */
  async rate({ actor, titleId, stars, comment = '' }) {
    await simulateLatency();
    requireRole(actor, ['member']);
    const score = Number(stars);
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Give between 1 and 5 stars.');
    }
    const borrowed = loanRepository.listAll().some((l) => l.memberId === actor.userId && l.titleId === titleId);
    if (!borrowed) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'You can rate a book after you have borrowed it.');
    }
    const existing = ratingRepository.listAll().find((r) => r.memberId === actor.userId && r.titleId === titleId);
    return ratingRepository.save({
      id: existing?.id ?? newId('RT'),
      memberId: actor.userId,
      titleId,
      stars: score,
      comment: String(comment ?? '').trim().slice(0, 300),
      createdAt: clockService.now().toISOString(),
    });
  },

  /** @returns {Promise<{average:number|null, count:number, items:Array}>} Ratings for one title, newest first. */
  async listForTitle(actor, titleId) {
    await simulateLatency();
    requireRole(actor, ['member', 'librarian', 'admin']);
    const users = userRepository.listAll();
    const items = ratingRepository
      .listAll()
      .filter((r) => r.titleId === titleId)
      .map((r) => ({ ...r, memberName: users.find((u) => u.id === r.memberId)?.fullName ?? 'Member' }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const average = items.length ? items.reduce((sum, r) => sum + r.stars, 0) / items.length : null;
    return { average, count: items.length, items };
  },
};
