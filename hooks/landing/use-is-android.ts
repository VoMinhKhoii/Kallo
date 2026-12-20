'use client';

import { useSyncExternalStore } from 'react';
import { isAndroid } from '@/lib/infra/platform/in-app-browser';

const subscribe = () => () => {};

export function useIsAndroid(): boolean {
  return useSyncExternalStore(subscribe, isAndroid, () => false);
}
