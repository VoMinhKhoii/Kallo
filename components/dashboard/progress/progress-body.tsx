'use client';

import { useTranslations } from 'next-intl';
import { LoadSwap } from '@/components/shared/placeholder/load-swap';
import type { KeptRead } from '@/hooks/recovery/use-kept-read';
import type { TimeRange } from '@/lib/core/types/dashboard';
import type { WeightSummaryData } from '@/lib/core/types/weight';
import { DashboardSectionState } from '../dashboard-section-state';
import { ProgressStory } from './progress-story';
import { ProgressStorySkeleton } from './progress-story-skeleton';

interface ProgressBodyProps {
  isMeasured: boolean;
  weight: KeptRead<WeightSummaryData>;
  range: TimeRange;
  todayDate: string;
}

export function ProgressBody({
  isMeasured,
  weight,
  range,
  todayDate,
}: ProgressBodyProps) {
  const t = useTranslations('dashboard');

  if (isMeasured && weight.failed) {
    return (
      <DashboardSectionState
        message={t('progressLoadError')}
        actionLabel={t('retry')}
        isBusy={weight.retrying}
        onAction={weight.retry}
        variant="error"
      />
    );
  }

  return (
    <LoadSwap placeholder={<ProgressStorySkeleton />}>
      {isMeasured && weight.data ? (
        <ProgressStory
          weightSummary={weight.data}
          range={range}
          todayDate={todayDate}
        />
      ) : null}
    </LoadSwap>
  );
}
