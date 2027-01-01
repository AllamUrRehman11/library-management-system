// Reports and dashboards (FR-A6, FR-A9). Admin only for reports. Every report can be exported as CSV.
import { loanRepository } from '@/lib/repositories/loan-repository';
import { titleRepository } from '@/lib/repositories/title-repository';
import { copyRepository } from '@/lib/repositories/copy-repository';
import { fineRepository } from '@/lib/repositories/fine-repository';
import { paymentRepository } from '@/lib/repositories/payment-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { reservationRepository } from '@/lib/repositories/reservation-repository';
import { acquisitionRepository } from '@/lib/repositories/acquisition-repository';
import { purchaseOrderRepository } from '@/lib/repositories/purchase-order-repository';
import { clockService } from '@/lib/services/clock-service';
import { requireRole } from '@/lib/security/permissions';
import { simulateLatency } from '@/lib/utils/simulate';

const monthOf = (iso) => (iso ? iso.slice(0, 7) : '');

/** Turns rows into CSV text. Values with commas or quotes are wrapped in quotes. */
export function toCsv(rows, columns) {
  const cell = (value) => {
    const text = value === null || value === undefined ? '' : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = columns.map((c) => cell(c.label)).join(',');
  const body = rows.map((row) => columns.map((c) => cell(row[c.key])).join(','));
  return [header, ...body].join('\n');
}

function titleName(id) {
  return titleRepository.listAll().find((t) => t.id === id)?.title ?? id;
}

export const reportsService = {
  /** Headline numbers for the admin dashboard (FR-A6). */
  async adminDashboard(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const now = clockService.now().getTime();
    const loans = loanRepository.listAll();
    return {
      titles: titleRepository.listAll().length,
      copies: copyRepository.listAll().length,
      issued: loans.filter((l) => l.state === 'active').length,
      overdue: loans.filter((l) => l.state === 'active' && new Date(l.dueAt).getTime() < now).length,
      reserved: reservationRepository.listAll().filter((r) => ['queued', 'held'].includes(r.state)).length,
      feesCollected: paymentRepository.listAll().reduce((sum, p) => sum + p.amount, 0),
      pendingAcquisitions:
        acquisitionRepository.listAll().filter((a) => a.state === 'suggested').length +
        purchaseOrderRepository.listAll().filter((o) => o.state === 'pending_approval').length,
    };
  },

  /** Most borrowed titles. */
  async popularBooks(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const counts = new Map();
    loanRepository.listAll().forEach((l) => counts.set(l.titleId, (counts.get(l.titleId) ?? 0) + 1));
    return [...counts.entries()]
      .map(([titleId, loans]) => ({ title: titleName(titleId), loans }))
      .sort((a, b) => b.loans - a.loans);
  },

  /** Loans that are past their due date right now. */
  async overdueItems(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const now = clockService.now().getTime();
    const users = userRepository.listAll();
    return loanRepository
      .listAll()
      .filter((l) => l.state === 'active' && new Date(l.dueAt).getTime() < now)
      .map((l) => ({
        member: users.find((u) => u.id === l.memberId)?.fullName ?? l.memberId,
        title: titleName(l.titleId),
        dueAt: l.dueAt.slice(0, 10),
        daysOverdue: Math.floor((now - new Date(l.dueAt).getTime()) / (24 * 60 * 60 * 1000)),
      }));
  },

  /** Fines charged and payments received, by month. */
  async fineCollection(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const months = new Map();
    const add = (month, key, amount) => {
      const row = months.get(month) ?? { month, charged: 0, collected: 0 };
      row[key] += amount;
      months.set(month, row);
    };
    fineRepository.listAll().forEach((f) => add(monthOf(f.createdAt), 'charged', f.amount));
    paymentRepository.listAll().forEach((p) => add(monthOf(p.createdAt), 'collected', p.amount));
    return [...months.values()].sort((a, b) => a.month.localeCompare(b.month));
  },

  /** Loans started per month. */
  async circulationByMonth(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const months = new Map();
    loanRepository.listAll().forEach((l) => {
      const month = monthOf(l.issuedAt);
      months.set(month, (months.get(month) ?? 0) + 1);
    });
    return [...months.entries()].map(([month, loans]) => ({ month, loans })).sort((a, b) => a.month.localeCompare(b.month));
  },

  /** Copies that were lost, with the member who had them. */
  async lostBooks(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const users = userRepository.listAll();
    const copies = copyRepository.listAll();
    return fineRepository
      .listAll()
      .filter((f) => f.reason === 'lost')
      .map((f) => ({
        barcode: copies.find((c) => c.id === f.copyId)?.barcode ?? '',
        title: titleName(f.titleId),
        member: users.find((u) => u.id === f.memberId)?.fullName ?? f.memberId,
        charged: f.amount,
      }));
  },

  /** Loans and fines per member. */
  async memberActivity(actor) {
    await simulateLatency();
    requireRole(actor, ['admin']);
    const loans = loanRepository.listAll();
    const fines = fineRepository.listAll();
    return userRepository
      .listAll()
      .filter((u) => u.role === 'member')
      .map((u) => ({
        member: u.fullName,
        memberType: u.memberType,
        loans: loans.filter((l) => l.memberId === u.id).length,
        active: loans.filter((l) => l.memberId === u.id && l.state === 'active').length,
        fines: fines.filter((f) => f.memberId === u.id).reduce((sum, f) => sum + f.amount, 0),
      }));
  },

  /** Member dashboard: current loans, fines owed, open reservations. */
  async memberSummary(actor) {
    await simulateLatency();
    requireRole(actor, ['member']);
    const loans = loanRepository.listAll().filter((l) => l.memberId === actor.userId && l.state === 'active');
    const owed = fineRepository
      .listAll()
      .filter((f) => f.memberId === actor.userId && f.status === 'unpaid')
      .reduce((sum, f) => sum + Math.max(0, f.amount - (f.paidAmount ?? 0)), 0);
    const open = reservationRepository
      .listAll()
      .filter((r) => r.memberId === actor.userId && ['queued', 'held'].includes(r.state)).length;
    return { activeLoans: loans.length, owed, openReservations: open };
  },
};
