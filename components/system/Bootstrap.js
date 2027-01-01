'use client';

// Starts the app-wide rules once in the browser: due-date notices and late-order checks run on every clock change.
import { useEffect } from 'react';
import { startCirculationTick } from '@/lib/services/circulation-tick';
import '@/lib/services/reservation-service';

export default function Bootstrap() {
  useEffect(() => {
    startCirculationTick();
  }, []);
  return null;
}
