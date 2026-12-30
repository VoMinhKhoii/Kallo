import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { useProgressHistory } from '@/hooks/dashboard/use-progress-history';
import type { KeptRead } from '@/hooks/recovery/use-kept-read';
import type {
  DayMark,
  ProgressPage,
} from '@/lib/domain/dashboard/progress/progress';
import { DashboardSectionState } from '../dashboard-section-state';
import { Days } from './days/days';
import { PROGRESS_GRID, ProgressFrame } from './progress-frame';
import { WeightChart } from './weight-chart/weight-chart';

interface ProgressCardsProps {
  page: ProgressPage;
  progress: ReturnType<typeof useProgressHistory>;
  userId: string;
  todayDate: string;
}

function ReadError({
  read,
  message,
}: {
  read: Pick<KeptRead<unknown>, 'retrying' | 'retry'>;
  message: string;
}) {
  const t = useTranslations('dashboard');
  return (
    <DashboardSectionState
      bare
      message={message}
      variant="error"
      actionLabel={t('retry')}
      isBusy={read.retrying}
      onAction={read.retry}
    />
  );
}

export function ProgressCards({
  page,
  userId,
  todayDate,
  progress,
}: ProgressCardsProps) {
  const t = useTranslations('dashboard');
  const { weight, heatmap, archive } = progress;
  const [date, setDate] = useState<string>();
  const [group, setGroup] = useState<DayMark>();
  const picked = page.dates.find((day) => day.date === date);
  const onPick = (next?: string) => {
    setDate(next === date ? undefined : next);
    setGroup(undefined);
  };
  const onGroup = (next: DayMark) => {
    setDate(undefined);
    setGroup(group === next ? undefined : next);
  };
  if (page.pending) {
    if (archive.failed)
      return (
        <div className="flex min-h-[616px] items-center justify-center rounded-2xl border border-kallo-border/60 bg-card @[650px]:min-h-[356px]">
          <ReadError read={archive} message={t('progressView.historyError')} />
        </div>
      );
    return (
      <div className={PROGRESS_GRID}>
        <ProgressFrame />
        <ProgressFrame days />
      </div>
    );
  }
  return (
    <div
      className={PROGRESS_GRID}
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          event.currentTarget.contains(event.target as Node)
        )
          onPick();
      }}
    >
      <ProgressFrame>
        {weight.failed ? (
          <ReadError read={weight} message={t('progressLoadError')} />
        ) : (
          weight.data && (
            <WeightChart
              page={page}
              summary={weight.data}
              todayDate={todayDate}
              picked={picked}
              onPick={onPick}
            />
          )
        )}
      </ProgressFrame>
      <ProgressFrame days>
        {heatmap.failed ? (
          <ReadError read={heatmap} message={t('heatmapLoadError')} />
        ) : (
          heatmap.data && (
            <Days
              group={group}
              onGroup={onGroup}
              page={page}
              userId={userId}
              picked={picked}
              onPick={onPick}
            />
          )
        )}
      </ProgressFrame>
    </div>
  );
}
