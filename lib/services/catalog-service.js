// Catalog service: search and availability rules for titles and copies.
// The UI calls this service only. It never reads repositories or storage directly.

import { titleRepository } from '@/lib/repositories/title-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { categoryRepository } from '@/lib/repositories/category-repository';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

/**
 * Loads every title together with its category name and copy counts.
 * A title is "available" when at least one of its copies has status "available".
 */
async function loadCatalog() {
  const [titles, copies, categories] = await Promise.all([
    titleRepository.getAll(),
    copyRepository.getAll(),
    categoryRepository.getAll(),
  ]);

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  return titles.map((title) => {
    const titleCopies = copies.filter((copy) => copy.titleId === title.id);
    return {
      ...title,
      categoryName: categoryNames.get(title.categoryId) ?? 'Uncategorised',
      totalCopies: titleCopies.length,
      availableCopies: titleCopies.filter((copy) => copy.status === 'available').length,
      copies: titleCopies,
    };
  });
}

export const catalogService = {
  /** @returns {Promise<Array>} Categories for the filter dropdown. */
  async listCategories() {
    return categoryRepository.getAll();
  },

  /**
   * Searches titles.
   * @param {object}  [filters]
   * @param {string}  [filters.query]          Matches title, author or ISBN (case-insensitive).
   * @param {string}  [filters.categoryId]     A category id, or "all".
   * @param {boolean} [filters.availableOnly]  When true, only titles with an available copy.
   * @returns {Promise<Array>} Matching titles (without the copies list, to keep the payload small).
   * @throws {ServiceError} INVALID_INPUT when the category does not exist.
   */
  async listTitles({ query = '', categoryId = 'all', availableOnly = false } = {}) {
    const text = String(query).trim().toLowerCase();

    if (categoryId !== 'all') {
      const categories = await categoryRepository.getAll();
      if (!categories.some((category) => category.id === categoryId)) {
        throw new ServiceError(ErrorCodes.INVALID_INPUT, 'That category does not exist.');
      }
    }

    const catalog = await loadCatalog();

    return catalog
      .filter((item) => {
        const matchesText =
          !text || [item.title, item.author, item.isbn].some((value) => value.toLowerCase().includes(text));
        const matchesCategory = categoryId === 'all' || item.categoryId === categoryId;
        const matchesAvailability = !availableOnly || item.availableCopies > 0;
        return matchesText && matchesCategory && matchesAvailability;
      })
      .map((item) => {
        // Drop the copies list here. Use getTitle() when the full detail is needed.
        const { copies: _copies, ...summary } = item;
        return summary;
      });
  },

  /**
   * @param {string} titleId e.g. "T001"
   * @returns {Promise<object>} The title with its category, counts and copies.
   * @throws {ServiceError} NOT_FOUND when the title does not exist.
   */
  async getTitle(titleId) {
    const catalog = await loadCatalog();
    const found = catalog.find((item) => item.id === titleId);
    if (!found) {
      throw new ServiceError(ErrorCodes.NOT_FOUND, 'That title could not be found.');
    }
    return found;
  },

  /** @returns {Promise<object>} Headline numbers for the portal dashboards. */
  async getSummary() {
    const [titles, copies] = await Promise.all([titleRepository.getAll(), copyRepository.getAll()]);
    return {
      titles: titles.length,
      copies: copies.length,
      available: copies.filter((copy) => copy.status === 'available').length,
      onLoan: copies.filter((copy) => copy.status === 'on_loan').length,
      held: copies.filter((copy) => copy.status === 'held').length,
    };
  },
};
