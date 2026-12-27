'use client';

import { type ReactNode, useMemo } from 'react';
import {
  type RegionalChoice,
  RegionalContext,
} from '@/lib/core/regional/regional-context';

export function RegionalProvider({
  country,
  weekStartsOn = null,
  children,
}: Partial<RegionalChoice> & { country: string | null; children: ReactNode }) {
  const value = useMemo(
    () => ({ country, weekStartsOn }),
    [country, weekStartsOn]
  );
  return <RegionalContext value={value}>{children}</RegionalContext>;
}
