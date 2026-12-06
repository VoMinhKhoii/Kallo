'use client';

import { useState } from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { type InputMode, MODE_FEATURE } from '@/lib/domain/logging/types';

export function useLoggingMode() {
  const { locked } = usePremiumGuard();
  const [picked, setPicked] = useState<InputMode | null>(null);
  const loggingMode: InputMode =
    picked ?? (locked(MODE_FEATURE.normal) ? 'manual' : 'normal');
  return [loggingMode, setPicked] as const;
}
