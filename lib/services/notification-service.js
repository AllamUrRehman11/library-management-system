// Notification service: in-app notices for members (hold ready, hold expired, and later due dates, fines and decisions).
// Other services call create(); screens call listForUser() and markAllRead().

import { notificationRepository } from '@/lib/repositories/notification-repository';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { simulateLatency } from '@/lib/utils/simulate';
import { ServiceError, ErrorCodes } from '@/lib/utils/errors';
import { newId } from '@/lib/utils/ids';

// Kinds of notice the brief asks for. Unknown kinds are refused.
export const NOTICE_TYPES = [
  'reservation_ready',
  'reservation_expired',
  'due_soon',
  'overdue',
  'fine_added',
  'acquisition_decision',
  'loan_issued',
  'loan_renewed',
  'loan_returned',
  'fine_paid',
  'waiver_decided',
  'order_late',
  'order_decision',
  'ebook_access',
  'general',
];

export const notificationService = {
  /**
   * Creates a notice for one member and tells every open tab.
   * Synchronous, because the reservation service calls it in the middle of a change.
   */
  create({ userId, type, message }) {
    if (!NOTICE_TYPES.includes(type)) {
      throw new ServiceError(ErrorCodes.INVALID_INPUT, 'Unknown notice type.');
    }
    const notice = {
      id: newId('N'),
      userId,
      type,
      message,
      createdAt: clockService.now().toISOString(), // the demo date, so notices follow the demo clock
      read: false,
    };
    notificationRepository.add(notice);
    eventBus.emit('notification:new', { userId });
    return notice;
  },

  /** @returns {Promise<Array>} Notices for one member, newest first. */
  async listForUser(userId) {
    await simulateLatency();
    return notificationRepository
      .listAll()
      .filter((notice) => notice.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** Marks every notice of one member as read. */
  async markAllRead(userId) {
    await simulateLatency();
    const all = notificationRepository.listAll();
    all.forEach((notice) => {
      if (notice.userId === userId) notice.read = true;
    });
    notificationRepository.replaceAll(all);
    eventBus.emit('notification:new', { userId });
  },
};
