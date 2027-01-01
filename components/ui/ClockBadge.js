'use client';

// ClockBadge: shows the demo date in the top bar, so everyone sees which day the rules are using.

import { useEffect, useState } from 'react';
import { clockService } from '@/lib/services/clock-service';
import { eventBus } from '@/lib/events/event-bus';
import { formatDate } from '@/lib/utils/format';

export default function ClockBadge() {
  const [state, setState] = useState(null);

  useEffect(() => {
    clockService.getState().then(setState).catch(() => {});
    return eventBus.subscribe('clock:changed', setState);
  }, []);

  if (!state) return null;

  return (
    <span className="clock-badge" title="Demo date used by every deadline and hold">
      🗓 {formatDate(state.date)}
    </span>
  );
}
