'use client';

import { useTranslations } from 'next-intl';
import type { KeptRead } from '@/hooks/recovery/use-kept-read';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import type { MealEntry, NutritionData } from '@/lib/core/types/dashboard';
import type { Goal } from '@/lib/domain/onboarding/types';
import { DashboardSectionState } from '../dashboard-section-state';
import { TodayDock } from './today-dock';
import { TodayDockPending } from './today-dock-pending';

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

  if (today.data) {
    return (
      <TodayDock
        goal={goal}
        isStreaming={isStreaming}
        meals={meals}
        nutrition={nutrition}
      />
    );
  }
  if (today.failed) {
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
  return <TodayDockPending message={t('todayLoading')} />;
}
