'use client';

import type { ReactNode } from 'react';
import { RegionalCountryContext } from '@/lib/core/regional/regional-context';

export function RegionalProvider({
  country,
  children,
}: {
  country: string | null;
  children: ReactNode;
}) {
  return (
    <RegionalCountryContext value={country}>{children}</RegionalCountryContext>
  );
}
