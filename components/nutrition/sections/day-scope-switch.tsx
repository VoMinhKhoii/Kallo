'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { NutritionDayScope } from '@/lib/domain/nutrition/types';

interface DayScopeSwitchProps {
  scope: NutritionDayScope;
  onScopeChange: (scope: NutritionDayScope) => void;
}

export function DayScopeSwitch({ scope, onScopeChange }: DayScopeSwitchProps) {
  const t = useTranslations('nutrition');
  const onComplete = scope === 'complete';

  return (
    <button
      type="button"
      onClick={() => onScopeChange(onComplete ? 'all' : 'complete')}
      className="-mt-1 inline-flex shrink-0 items-center gap-1.5 font-medium text-xs desk:text-sm leading-normal text-kallo-text-muted underline-offset-4 transition-colors hover:text-kallo-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent"
    >
      {onComplete ? null : (
        <ArrowLeft className="size-icon-small" aria-hidden="true" />
      )}
      {t(onComplete ? 'rhythm.loggedDays' : 'rhythm.completeDays')}
      {onComplete ? (
        <ArrowRight className="size-icon-small" aria-hidden="true" />
      ) : null}
    </button>
  );
}
