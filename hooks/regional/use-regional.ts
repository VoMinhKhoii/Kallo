'use client';

import { useLocale } from 'next-intl';
import { useContext, useMemo } from 'react';
import { type Regional, resolveRegional } from '@/lib/core/regional/regional';
import { RegionalContext } from '@/lib/core/regional/regional-context';

export function useRegional(): Regional {
  const language = useLocale();
  const { country, weekStartsOn } = useContext(RegionalContext);
  return useMemo(
    () => resolveRegional(language, country, weekStartsOn),
    [language, country, weekStartsOn]
  );
}
