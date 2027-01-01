// Announcement service: a notice shown on every member dashboard until a chosen date (FR-A11).
import { announcementRepository } from '@/lib/repositories/announcement-repository';
import { auditService } from '@/lib/services/audit-service';
import { clockService } from '@/lib/services/clock-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { newId } from '@/lib/utils/ids';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

export const announcementService = {
  /** Admin creates a notice that stays up until the end of the given date (YYYY-MM-DD). */
  async create(actor, { text, until }) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const message = String(text ?? '').trim();
    if (!message) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Write the notice.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(until ?? ''))) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Choose the last day the notice is shown.');
    }
    const notice = announcementRepository.save({
      id: newId('AN'),
      text: message,
      until,
      createdBy: actor.userId,
      createdAt: clockService.now().toISOString(),
    });
    auditService.record({ actor, action: 'announcement.create', subject: notice.id, detail: `Until ${until}` });
    return notice;
  },

  /** Notices still shown today. Members see these on their dashboard. */
  async listActive(actor) {
    await simulateLatency();
    requireRole(actor, ['member', 'admin', 'librarian', 'acquisitions']);
    const today = clockService.now().toISOString().slice(0, 10);
    return announcementRepository
      .listAll()
      .filter((a) => a.until >= today)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async remove(actor, id) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    announcementRepository.remove(id);
    auditService.record({ actor, action: 'announcement.remove', subject: id, detail: '' });
  },
};
