import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { nowMs } from '@/core/utils/datetime';

/** Home's three greetings. */
export type PartOfDay = 'morning' | 'afternoon' | 'evening';

/**
 * The part of day for Home's greeting, in local time. The legacy has no time-of-day
 * greeting (only "Hi! name"), so these are simple hours: 05:00-11:59 morning,
 * 12:00-16:59 afternoon, the rest evening.
 */
export function partOfDayAt(ms: number): PartOfDay {
  const hour = new Date(ms).getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  return 'evening';
}

/**
 * The part of day now. Home stays mounted the whole shift, so it is worked out again
 * each time Home comes into view and each time the app comes back to the front.
 */
export function usePartOfDay(): PartOfDay {
  const [partOfDay, setPartOfDay] = useState<PartOfDay>(() => partOfDayAt(nowMs()));

  const refresh = useCallback(() => {
    setPartOfDay(partOfDayAt(nowMs()));
  }, []);

  useFocusEffect(refresh);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return partOfDay;
}
