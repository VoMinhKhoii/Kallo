'use client';

import { createContext } from 'react';

export interface RegionalChoice {
  country: string | null;
  weekStartsOn: number | null;
}

export const RegionalContext = createContext<RegionalChoice>({
  country: null,
  weekStartsOn: null,
});
