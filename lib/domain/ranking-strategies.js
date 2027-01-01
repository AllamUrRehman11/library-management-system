// Strategy pattern for recommendation ranking. Each strategy orders the same titles a different way.
// The recommendation service takes any of these, so a new ranking does not change the service.

/** Ranks titles by how often they were borrowed. */
export const PopularityRanking = {
  name: 'popular',
  rank(titles, loanCounts) {
    return [...titles].sort((a, b) => (loanCounts.get(b.id) ?? 0) - (loanCounts.get(a.id) ?? 0));
  },
};

/** Ranks titles by how many of the given category they are, then by popularity. */
export function categoryRanking(categoryId) {
  return {
    name: 'category',
    rank(titles, loanCounts) {
      return [...titles].sort((a, b) => {
        const aMatch = a.categoryId === categoryId ? 1 : 0;
        const bMatch = b.categoryId === categoryId ? 1 : 0;
        return bMatch - aMatch || (loanCounts.get(b.id) ?? 0) - (loanCounts.get(a.id) ?? 0);
      });
    },
  };
}
