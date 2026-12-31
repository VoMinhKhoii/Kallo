'use client';

import { type RefObject, useEffect, useRef } from 'react';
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
  const waiting = useRef(feed);
  useEffect(() => {
    if (feed.day.isDayLoading) waiting.current = feed;
  });
  const view = shown?.feed ?? (feed.day.isDayLoading ? feed : waiting.current);
  const day: T['day'] = view.day;
  return {
    view,
    day,
    date: shown?.date,
    loading: !shown,
    held,
    bones: boneAge(age),
  };
}
