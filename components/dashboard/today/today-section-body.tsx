'use client';

import { useTranslations } from 'next-intl';
import { LoadSwap } from '@/components/shared/placeholder/load-swap';
import type { KeptRead } from '@/hooks/recovery/use-kept-read';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { MealEntry, NutritionData } from '@/lib/core/types/dashboard';
import type { Goal } from '@/lib/domain/onboarding/types';
import { DashboardSectionState } from '../dashboard-section-state';
import { TodayDock } from './today-dock';
import { TodayDockSkeleton } from './today-dock-skeleton';

interface TodaySectionBodyProps {
  today: KeptRead<PersistedMeal[]>;
  meals: MealEntry[];
  nutrition: NutritionData;
  goal: Goal | null;
  isStreaming: boolean;
}

export function TodaySectionBody({
  today,
  meals,
  nutrition,
  goal,
  isStreaming,
}: TodaySectionBodyProps) {
  const t = useTranslations('dashboard');

  if (!today.data && today.failed) {
    return (
      <DashboardSectionState
        message={t('todayLoadError')}
        actionLabel={t('retry')}
        isBusy={today.retrying}
        onAction={today.retry}
        variant="error"
      />
    );
  }
  return (
    <LoadSwap placeholder={<TodayDockSkeleton />}>
      {today.data ? (
        <TodayDock
          goal={goal}
          isStreaming={isStreaming}
          meals={meals}
          nutrition={nutrition}
        />
      ) : null}
    </LoadSwap>
  );
}
