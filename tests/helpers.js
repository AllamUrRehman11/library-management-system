// Shared test helpers: fixed actors (the seed accounts) and a way to move the demo clock.
import { clockRepository } from '@/lib/repositories/clock-repository';

export const librarian = { userId: 'U002', role: 'librarian' };
export const admin = { userId: 'U001', role: 'admin' };
export const officer = { userId: 'U004', role: 'acquisitions' };

/** Moves the demo clock to `days` days from today. */
export function setClockDays(days) {
  clockRepository.write({ offsetDays: days });
}

/** Registers a fresh member (a Student) and returns their session-like actor. */
export async function newMember(accountService, name = 'Test Student') {
  const user = await accountService.register({
    fullName: name,
    username: `u${Math.random().toString(36).slice(2, 10)}`,
    password: 'secret1',
  });
  return { userId: user.id, role: 'member' };
}
