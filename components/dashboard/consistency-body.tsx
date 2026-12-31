'use client';

import { useTranslations } from 'next-intl';
import { LoadSwap } from '@/components/shared/placeholder/load-swap';
import type { KeptRead } from '@/hooks/recovery/use-kept-read';
import type {
  DashboardProfile,
  HeatmapData,
  HeatmapRange,
} from '@/lib/core/types/dashboard';
import { DashboardSectionState } from './dashboard-section-state';
import { AdherenceHeatmap } from './progress/adherence-heatmap';
import { HeatmapSkeleton } from './progress/progress-section-skeleton';

interface ConsistencyBodyProps {
  /** False until the card has a width to pick its range from. */
  isMeasured: boolean;
  heatmap: KeptRead<HeatmapData>;
  range: HeatmapRange;
  profile: DashboardProfile;
  todayDate: string;
}

/** The Consistency card's contents: skeleton, error, or the heatmap. */
export function ConsistencyBody({
  isMeasured,
  heatmap,
  range,
  profile,
  todayDate,
}: ConsistencyBodyProps) {
  const t = useTranslations('dashboard');

  if (isMeasured && heatmap.failed) {
    return (
      <DashboardSectionState
        bare
        message={t('heatmapLoadError')}
        actionLabel={t('retry')}
        isBusy={heatmap.retrying}
        onAction={heatmap.retry}
        variant="error"
      />
    );
  }

  return (
    <LoadSwap placeholder={<HeatmapSkeleton range={range} />}>
      {isMeasured && heatmap.data ? (
        <AdherenceHeatmap
          data={heatmap.data}
          range={range}
          userId={profile.userId}
          todayDate={todayDate}
        />
      ) : null}
    </LoadSwap>
  );
}
