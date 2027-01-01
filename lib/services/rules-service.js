// Rules service: member types and library rules (FR-A3, FR-A4). Admin only. Every change is audited.
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { auditService } from '@/lib/services/audit-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';

const NUMBER_FIELDS = {
  memberType: ['borrowLimit', 'loanDays', 'renewalLimit', 'finePerDay'],
  library: [
    'graceDays',
    'maxFineCap',
    'lostProcessingFee',
    'reservationHoldDays',
    'unpaidFineThreshold',
    'waiverApprovalAmount',
    'dueSoonDays',
    'purchaseApprovalAmount',
    'ebookAccessDays',
    'ebookReaderLimit',
  ],
};

/** Turns form fields into numbers and refuses negative or empty values. */
function cleanNumbers(fields, names) {
  const out = {};
  names.forEach((name) => {
    if (fields[name] === undefined) return;
    const value = Number(fields[name]);
    if (!Number.isFinite(value) || value < 0) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, `${name} must be a number of zero or more.`);
    }
    out[name] = value;
  });
  return out;
}

export const rulesService = {
  /** Every rule. Any signed-in user may read them (the forms show limits and fines). */
  async getRules(actor) {
    await simulateLatency();
    requireRole(actor, ['admin', 'librarian', 'member', 'acquisitions']);
    return rulesRepository.get();
  },

  /** Changes one member type's limits and rates. */
  async updateMemberType(actor, typeId, fields) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const rules = rulesRepository.get();
    const type = rules.memberTypes.find((t) => t.id === typeId);
    if (!type) throw new ServiceError(ErrorCodes.NOT_FOUND, 'That member type could not be found.');

    const label = String(fields.label ?? type.label).trim();
    if (!label) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a name for the member type.');
    const before = { ...type };
    Object.assign(type, { label }, cleanNumbers(fields, NUMBER_FIELDS.memberType));
    rulesRepository.set(rules);
    auditService.record({ actor, action: 'rules.memberType', subject: typeId, detail: JSON.stringify({ before, after: type }) });
    return type;
  },

  /** Adds a member type (for example "Staff"). Ids are made from the name and must be unique. */
  async addMemberType(actor, fields) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const label = String(fields.label ?? '').trim();
    if (!label) throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Enter a name for the member type.');
    const rules = rulesRepository.get();
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id || rules.memberTypes.some((t) => t.id === id)) {
      throw new ServiceError(ErrorCodes.CONFLICT, 'A member type with that name already exists.');
    }
    const type = {
      id,
      label,
      borrowLimit: 1,
      loanDays: 7,
      renewalLimit: 0,
      finePerDay: 10,
      ...cleanNumbers(fields, NUMBER_FIELDS.memberType),
    };
    rules.memberTypes.push(type);
    rulesRepository.set(rules);
    auditService.record({ actor, action: 'rules.memberType.add', subject: id, detail: label });
    return type;
  },

  /** Changes library-wide settings (grace days, fine cap, fees, hold days and approval amounts). */
  async updateLibrary(actor, fields) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const rules = rulesRepository.get();
    const before = { ...rules.library };
    Object.assign(rules.library, cleanNumbers(fields, NUMBER_FIELDS.library));
    rulesRepository.set(rules);
    auditService.record({ actor, action: 'rules.library', subject: 'library', detail: JSON.stringify({ before, after: rules.library }) });
    return rules.library;
  },
};
