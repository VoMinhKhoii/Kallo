'use client';

import type { RefObject } from 'react';
import { boneAge } from '@/components/shared/placeholder/load-swap';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { useTopOnChange } from '@/hooks/gestures/use-top-on-change';

interface DayFeed {
  day: { isDayLoading: boolean };
  scrollRef: RefObject<HTMLElement | null>;
}

export function useShownDay<T extends DayFeed>(feed: T, date: string) {
  const { shown, held, age } = useLoadGate(
    feed.day.isDayLoading ? undefined : { feed, date },
    { holds: true }
  );
  useTopOnChange(feed.scrollRef, shown?.date);
  const view = shown?.feed ?? feed;
  const day: T['day'] = view.day;
  return { view, day, loading: !shown, held, bones: boneAge(age) };
}
