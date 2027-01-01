// Category service: book categories (FR-A5). Admin only. A category with titles cannot be removed.
import { categoryRepository } from '@/lib/repositories/category-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { auditService } from '@/lib/services/audit-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

export const categoryService = {
  async list(actor) {
    await simulateLatency();
    requireRole(actor, ['admin', 'librarian', 'member', 'acquisitions']);
    return categoryRepository.listAll();
  },

  async add(actor, name) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const clean = String(name ?? '').trim();
    if (!clean) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a category name.');
    const id = `cat-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (categoryRepository.listAll().some((c) => c.id === id || c.name.toLowerCase() === clean.toLowerCase())) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'That category already exists.');
    }
    const category = categoryRepository.save({ id, name: clean });
    auditService.record({ actor, action: 'category.add', subject: id, detail: clean });
    return category;
  },

  async rename(actor, id, name) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const category = categoryRepository.listAll().find((c) => c.id === id);
    if (!category) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That category could not be found.');
    const clean = String(name ?? '').trim();
    if (!clean) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a category name.');
    category.name = clean;
    categoryRepository.save(category);
    auditService.record({ actor, action: 'category.rename', subject: id, detail: clean });
    return category;
  },

  async remove(actor, id) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    if (titleRepository.listAll().some((t) => t.categoryId === id)) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'Move or remove the titles in this category first.');
    }
    categoryRepository.remove(id);
    auditService.record({ actor, action: 'category.remove', subject: id, detail: '' });
  },
};
