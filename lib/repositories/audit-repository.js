// Audit repository: append-only list of admin and librarian actions.
import auditRepositorySeed from '@/data/seed/audit_log.json';
import { BaseRepository } from '@/lib/repositories/base-repository';

class AuditRepository extends BaseRepository {
  constructor() {
    super({ name: 'audit_log', seed: auditRepositorySeed });
  }
}

export const auditRepository = new AuditRepository();
