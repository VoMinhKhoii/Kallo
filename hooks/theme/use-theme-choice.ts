'use client';

import { useSyncExternalStore } from 'react';
import {
  readResolvedTheme,
  readThemeChoice,
  subscribeTheme,
  writeThemeChoice,
} from '@/lib/core/theme/theme-store';
import type { AppTheme, ThemeChoice } from '@/lib/core/theme/themes';

export function useThemeChoice(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const choice = useSyncExternalStore(
    subscribeTheme,
    readThemeChoice,
    () => 'system' as const
  );
  return [choice, writeThemeChoice];
}

export function useResolvedTheme(): AppTheme {
  return useSyncExternalStore(
    subscribeTheme,
    readResolvedTheme,
    () => 'light' as const
  );
}
