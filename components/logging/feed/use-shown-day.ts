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
  const { shown, age } = useLoadGate(feed.day.isDayLoading ? undefined : feed);
  useTopOnChange(feed.scrollRef, date);
  const waiting = useRef(feed);
  useEffect(() => {
    if (feed.day.isDayLoading) waiting.current = feed;
  });
  const view = shown ?? (feed.day.isDayLoading ? feed : waiting.current);
  const day: T['day'] = view.day;
  return {
    view,
    day,
    loading: !shown,
    bones: boneAge(age),
  };
}
