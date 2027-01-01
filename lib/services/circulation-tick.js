// Time-based rules that run when the demo clock moves (brief: due-date alerts, expiries).
// Due soon and overdue notices are sent once per loan. Late purchase orders are flagged once.
// Subscribed once, from the app shell, so every open tab runs the same checks (the event bus carries the clock).
import { loanRepository } from '@/lib/repositories/loan-repository';
import { rulesRepository } from '@/lib/repositories/rules-repository';
import { notificationService } from '@/lib/services/notification-service';
import { acquisitionService } from '@/lib/services/acquisition-service';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { titleRepository } from '@/lib/repositories/title-repository';
import { formatDate } from '@/lib/utils/format';

const DAY_MS = 24 * 60 * 60 * 1000;

export function runCirculationTick() {
  const now = clockService.now();
  const { dueSoonDays } = rulesRepository.get().library;
  const titles = titleRepository.listAll();

  loanRepository.listAll().forEach((loan) => {
    if (loan.state !== 'active') return;
    const due = new Date(loan.dueAt).getTime();
    const title = titles.find((t) => t.id === loan.titleId)?.title ?? 'a book';
    let changed = false;

    if (due < now.getTime() && !loan.overdueNotified) {
      notificationService.create({ userId: loan.memberId, type: 'overdue', message: `"${title}" is overdue. Please return it.` });
      loan.overdueNotified = true;
      changed = true;
    } else if (due >= now.getTime() && due - now.getTime() <= dueSoonDays * DAY_MS && !loan.dueSoonNotified) {
      notificationService.create({
        userId: loan.memberId,
        type: 'due_soon',
        message: `"${title}" is due on ${formatDate(loan.dueAt)}.`,
      });
      loan.dueSoonNotified = true;
      changed = true;
    }

    if (changed) {
      const { loanRepository: repo } = { loanRepository };
      repo.save(loan);
    }
  });

  acquisitionService.flagLateOrders();
  eventBus.emit('loan:changed', {});
}

// Runs on every clock change in every open tab.
let started = false;
export function startCirculationTick() {
  if (started) return;
  started = true;
  eventBus.subscribe('clock:changed', () => runCirculationTick());
  runCirculationTick();
}
