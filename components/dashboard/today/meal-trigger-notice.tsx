'use client';

import { useTranslations } from 'next-intl';
import type { DashboardMealStream } from '@/hooks/dashboard/use-dashboard-meal-log';

export function MealTriggerNotice({
  streaming,
}: {
  streaming: DashboardMealStream;
}) {
  const td = useTranslations('dashboard');

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-1 py-2">
      <span
        role="alert"
        className="min-w-0 flex-auto text-kallo-danger text-sm [overflow-wrap:anywhere]"
      >
        {streaming.error}
      </span>
      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={streaming.onRetry}
          className="shrink-0 font-medium text-kallo-text text-xs desk:text-sm underline-offset-2 hover:underline"
        >
          {streaming.estimateGone ? td('streaming.analyzeAgain') : td('retry')}
        </button>
        <button
          type="button"
          onClick={streaming.onDismiss}
          className="shrink-0 text-kallo-text-muted text-xs desk:text-sm underline-offset-2 hover:underline"
        >
          {td('streaming.dismiss')}
        </button>
      </div>
    </div>
  );
}
