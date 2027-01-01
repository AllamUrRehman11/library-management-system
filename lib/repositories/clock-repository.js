// Clock repository: stores how far the demo clock has been moved, so the demo date survives a reload.
import { storage } from '@/lib/storage/storage';

const KEY = 'demo-clock';

export const clockRepository = {
  /** @returns {{ offsetDays: number }} How many days the demo clock is ahead of the real date. */
  read() {
    return storage.read(KEY, { offsetDays: 0 });
  },

  /** @returns {boolean} false when the browser refused to save. */
  write(state) {
    return storage.write(KEY, state);
  },
};
