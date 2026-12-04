'use client';

import { useSyncExternalStore } from 'react';
import { isLateNight } from '@/lib/core/date/time-of-day';

const subscribe = () => () => {};

const getIsLateNight = () => isLateNight(new Date().getHours());

const getServerSnapshot = () => false;

export function useIsLateNight(): boolean {
  return useSyncExternalStore(subscribe, getIsLateNight, getServerSnapshot);
}
