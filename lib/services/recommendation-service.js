// Recommendation service: popular titles and "borrowed together" suggestions (FR-S9).
// The ranking is a Strategy (lib/domain/ranking-strategies.js). This service only gathers the data.
import { loanRepository } from '@/lib/repositories/loan-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { PopularityRanking, categoryRanking } from '@/lib/domain/ranking-strategies';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';

/** How many times each title has been borrowed. */
function loanCounts() {
  const counts = new Map();
  loanRepository.listAll().forEach((l) => counts.set(l.titleId, (counts.get(l.titleId) ?? 0) + 1));
  return counts;
}

export const recommendationService = {
  /** Most borrowed titles. Member or librarian. */
  async popular(actor, limit = 5) {
    await simulateLatency();
    requireRole(actor, ['member', 'librarian']);
    return PopularityRanking.rank(titleRepository.listAll(), loanCounts()).slice(0, limit);
  },

  /**
   * Titles that members who borrowed this member's books also borrowed. Ranked by category match, then popularity.
   * @returns {Promise<Array>}
   */
  async forMember(actor, limit = 5) {
    await simulateLatency();
    requireRole(actor, ['member']);
    const loans = loanRepository.listAll();
    const mine = new Set(loans.filter((l) => l.memberId === actor.userId).map((l) => l.titleId));
    const titles = titleRepository.listAll();
    const myCategory = titles.find((t) => mine.has(t.id))?.categoryId ?? null;

    // Co-borrowing: other members who read any of my titles, and what else they read.
    const peers = new Set(loans.filter((l) => mine.has(l.titleId) && l.memberId !== actor.userId).map((l) => l.memberId));
    const candidateIds = new Set(
      loans.filter((l) => peers.has(l.memberId) && !mine.has(l.titleId)).map((l) => l.titleId)
    );
    const candidates = titles.filter((t) => candidateIds.has(t.id));
    const ranked = myCategory
      ? categoryRanking(myCategory).rank(candidates, loanCounts())
      : PopularityRanking.rank(candidates, loanCounts());
    return ranked.slice(0, limit);
  },
};
