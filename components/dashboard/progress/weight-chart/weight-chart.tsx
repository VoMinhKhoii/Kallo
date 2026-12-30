import { useTranslations } from 'next-intl';
import type { WeightSummaryData } from '@/lib/core/types/weight';
import { cn } from '@/lib/core/ui/cn';
import type { ProgressPage } from '@/lib/domain/dashboard/progress/progress';
import { type DaySelection, ProgressFigure } from '../progress-figure';
import { WeightLogDialog } from '../weight-log-dialog';
import { WeightPlot } from './weight-plot';

interface WeightChartProps extends DaySelection {
  page: ProgressPage;
  summary: WeightSummaryData;
  todayDate: string;
}

export function WeightChart({
  page,
  summary,
  todayDate,
  picked,
  onPick,
}: WeightChartProps) {
  const t = useTranslations('dashboard');
  const { current, change } = page.weight;
  const lastKnown =
    page.position === 0 &&
    summary.currentWeightDate &&
    summary.currentWeightDate <= todayDate
      ? summary.currentWeight
      : undefined;
  const kg = picked ? picked.kg : (current?.kg ?? lastKnown);
  return (
    <>
      <ProgressFigure
        unit={t('units.kg')}
        value={kg?.toFixed(1) ?? '—'}
        picked={picked}
        onPick={onPick}
        change={
          change && (
            <span
              className={cn(
                'ml-1 whitespace-nowrap rounded-lg px-2 py-1 font-medium text-kallo-text text-xs tabular-nums',
                {
                  'bg-kallo-success/15': change.tone === 'good',
                  'bg-kallo-danger/15': change.tone === 'bad',
                  'bg-kallo-track': change.tone === 'neutral',
                }
              )}
            >
              {t(`progressView.weight.${change.direction}`, {
                amount: change.amount.toFixed(1),
              })}
            </span>
          )
        }
      >
        {page.position === 0 && (
          <WeightLogDialog
            compact={!!change}
            currentWeight={summary.currentWeight}
            todayWeight={summary.todayWeight}
            todayDate={todayDate}
          />
        )}
      </ProgressFigure>
      <WeightPlot page={page} picked={picked} onPick={onPick} />
    </>
  );
}
