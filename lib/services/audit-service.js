// Audit service: a record of inventory changes, role changes, rule changes, waiver decisions and undo steps (FR-A8).
// Every admin and librarian action that changes data is written here. Only the admin can read it.
import { auditRepository } from '@/lib/repositories/audit-repository';
import { clockService } from '@/lib/services/clock-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { newId } from '@/lib/utils/ids';

export const auditService = {
  /**
   * Adds one entry. Called by services, not by screens.
   * @param {object} entry
   * @param {{userId?:string, role?:string}|null} entry.actor Who did it (the session), or null for the system.
   * @param {string} entry.action e.g. "loan.issue", "rules.update", "waiver.approve".
   * @param {string} entry.subject The record it touched, e.g. a loan or copy id.
   * @param {string} [entry.detail] A short sentence for people to read.
   */
  record({ actor, action, subject, detail = '' }) {
    return auditRepository.save({
      id: newId('A'),
      at: clockService.now().toISOString(),
      actorId: actor?.userId ?? null,
      actorRole: actor?.role ?? 'system',
      action,
      subject: subject ?? '',
      detail,
    });
  },

  /** @returns {Promise<Array>} Every entry, newest first. Admin only. */
  async list(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    return auditRepository
      .listAll()
      .sort((a, b) => b.at.localeCompare(a.at));
  },
};
