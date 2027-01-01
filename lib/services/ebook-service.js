// E-book service: digital resources with a limit on readers at once, and an expiry date (FR-L13, FR-S10).
// A reader takes a slot for a number of days. The slot frees when the access ends.
import { ebookRepository } from '@/lib/repositories/ebook-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { notificationService } from '@/lib/services/notification-service';
import { clockService } from '@/lib/services/clock-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { formatDate } from '@/lib/utils/format';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const DAY_MS = 24 * 60 * 60 * 1000;

export const ebookService = {
  /** @returns {Promise<Array>} Every e-book with title, slots in use and expiry. */
  async list(actor) {
    await simulateLatency();
    requireRole(actor, ['librarian', 'member']);
    const now = clockService.now().getTime();
    const titles = titleRepository.listAll();
    return ebookRepository.listAll().map((ebook) => {
      const active = ebook.readers.filter((r) => new Date(r.accessUntil).getTime() > now);
      return {
        ...ebook,
        titleName: titles.find((t) => t.id === ebook.titleId)?.title ?? ebook.titleId,
        slotsInUse: active.length,
        slotsFree: Math.max(0, ebook.readerLimit - active.length),
        expired: new Date(ebook.expiresOn).getTime() < now,
        myAccessUntil: active.find((r) => r.memberId === actor.userId)?.accessUntil ?? null,
      };
    });
  },

  /**
   * A member opens an e-book. Takes a free slot, or reuses the slot they already hold.
   * @returns {Promise<{accessUntil:string}>} The date the access ends.
   */
  async read({ actor, ebookId }) {
    await simulateLatency();
    requireRole(actor, ['member']);
    const ebook = ebookRepository.listAll().find((e) => e.id === ebookId);
    if (!ebook) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That e-book could not be found.');

    const now = clockService.now();
    if (new Date(ebook.expiresOn).getTime() < now.getTime()) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'This e-book licence has expired.');
    }

    const library = rulesRepository.get().library;
    ebook.readers = ebook.readers.filter((r) => new Date(r.accessUntil).getTime() > now.getTime());
    const mine = ebook.readers.find((r) => r.memberId === actor.userId);
    if (mine) return { accessUntil: mine.accessUntil };

    if (ebook.readers.length >= ebook.readerLimit) {
      throw new ServiceError(ErrorCodes.NOT_ALLOWED, 'All reader slots are in use right now. Try again later.');
    }

    const until = new Date(Math.min(now.getTime() + library.ebookAccessDays * DAY_MS, new Date(ebook.expiresOn).getTime()));
    ebook.readers.push({ memberId: actor.userId, accessUntil: until.toISOString() });
    ebookRepository.save(ebook);

    const title = titleRepository.listAll().find((t) => t.id === ebook.titleId);
    notificationService.create({
      userId: actor.userId,
      type: 'ebook_access',
      message: `You can read "${title?.title}" until ${formatDate(until.toISOString())}.`,
    });
    return { accessUntil: until.toISOString() };
  },
};
