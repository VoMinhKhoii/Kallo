'use client';

import { useLocale } from 'next-intl';
import { useContext, useMemo } from 'react';
import { type Regional, resolveRegional } from '@/lib/core/regional/regional';
import { RegionalCountryContext } from '@/lib/core/regional/regional-context';

export function useRegional(): Regional {
  const language = useLocale();
  const country = useContext(RegionalCountryContext);
  return useMemo(() => resolveRegional(language, country), [language, country]);
}
