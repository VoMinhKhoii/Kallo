import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { OptionStrip } from '@/components/shared/form-controls/form-controls';
import { useRegional } from '@/hooks/regional/use-regional';
import { formatMonth, formatRange } from '@/lib/core/regional/regional';
import type {
  ProgressPage,
  ProgressView,
} from '@/lib/domain/dashboard/progress/progress';

interface ProgressNavProps {
  page: ProgressPage;
  onView: (view: ProgressView) => void;
  onStep: (step: number) => void;
}

const STEP =
  'flex size-10 shrink-0 items-center justify-center rounded-xl text-kallo-text transition-colors enabled:hover:bg-kallo-hover focus-visible:outline-2 focus-visible:outline-kallo-accent disabled:opacity-25';

export function ProgressNav({ page, onView, onStep }: ProgressNavProps) {
  const t = useTranslations('dashboard');
  const regional = useRegional();
  const { view, first, last } = page;

  return (
    <div className="grid grid-cols-[1fr_auto] items-center @[620px]:grid-cols-[1fr_auto_1fr]">
      <h2 className="font-semibold text-[17px] text-kallo-text md:font-medium md:text-kallo-text-muted md:text-xs md:uppercase md:tracking-[0.08em]">
        {t('progress')}
      </h2>
      <div className="col-span-full row-start-2 flex items-center justify-center @[620px]:col-span-1 @[620px]:col-start-2 @[620px]:row-start-1">
        <button
          type="button"
          disabled={!page.hasEarlier}
          className={STEP}
          aria-label={t(`progressView.earlier.${view}`)}
          onClick={() => onStep(1)}
        >
          <ChevronLeft aria-hidden className="size-icon-inline" />
        </button>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="min-w-24 text-center font-medium text-kallo-text text-sm tabular-nums"
        >
          {view === 'month'
            ? formatMonth(regional, first)
            : formatRange(regional, first, last)}
        </span>
        <button
          type="button"
          disabled={page.position === 0}
          className={STEP}
          aria-label={t(`progressView.later.${view}`)}
          onClick={() => onStep(-1)}
        >
          <ChevronRight aria-hidden className="size-icon-inline" />
        </button>
      </div>
      <div className="w-40 justify-self-end whitespace-nowrap">
        <OptionStrip<ProgressView>
          options={[
            { value: 'month', label: t('progressView.views.month') },
            { value: 'ninetyDays', label: t('progressView.views.ninetyDays') },
          ]}
          label={t('progressView.period')}
          value={view}
          onChange={onView}
        />
      </div>
    </div>
  );
}
