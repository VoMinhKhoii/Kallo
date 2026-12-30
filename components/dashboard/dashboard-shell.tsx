'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { useAiConsent } from '@/components/privacy/ai-consent-provider';
import { PullRefreshIndicator } from '@/components/shared/pull-refresh/pull-refresh-indicator';
import { useDashboardDateRefresh } from '@/hooks/dashboard/use-dashboard-date-refresh';
import { useDashboardMealLog } from '@/hooks/dashboard/use-dashboard-meal-log';
import { useDashboardQueries } from '@/hooks/dashboard/use-dashboard-queries';
import { usePullToRefresh } from '@/hooks/gestures/use-pull-to-refresh';
import type { DashboardProfile } from '@/lib/core/types/dashboard';
import { DashboardLayout } from './dashboard-layout';
import { DashboardUnavailable } from './dashboard-unavailable';
import { Progress } from './progress/progress';
import { InlineMealTrigger } from './today/meal-trigger';
import { TodaySectionBody } from './today/today-section-body';

export function DashboardShell({ profile }: { profile: DashboardProfile }) {
  const t = useTranslations('dashboard');
  const queryClient = useQueryClient();
  const todayDate = useDashboardDateRefresh(queryClient);
  const { today, progress, todayMeals, todayNutrition, unavailable, refresh } =
    useDashboardQueries({ todayDate, profile });
  const scrollRef = useRef<HTMLElement>(null);
  const pullRefresh = usePullToRefresh(scrollRef, refresh);
  // In-place meal logging: the input streams the AI analysis into the Today
  // card and auto-saves; the other sections step back while it runs.
  const { gate: aiConsent } = useAiConsent();
  const { openPaywall } = usePremiumGuard();
  const { submit, streaming, restoredDraft } = useDashboardMealLog({
    userId: profile.userId,
    todayDate,
    aiConsent,
    openPaywall,
  });

  return (
    <main
      ref={scrollRef}
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain bg-kallo-surface/30 font-sans-display dark:bg-transparent"
    >
      <PullRefreshIndicator {...pullRefresh} />
      <DashboardLayout
        composer={
          <InlineMealTrigger
            onSubmitMeal={submit}
            streaming={streaming}
            restoredDraft={restoredDraft}
          />
        }
        unavailable={
          unavailable.failed && (
            <DashboardUnavailable
              isRetrying={unavailable.retrying}
              onRetry={unavailable.retry}
            />
          )
        }
        title={t('today')}
        today={
          <TodaySectionBody
            goal={profile.goal}
            isStreaming={streaming.isActive}
            meals={todayMeals}
            nutrition={todayNutrition}
            today={today}
          />
        }
        progress={
          <Progress
            key={profile.userId}
            userId={profile.userId}
            todayDate={todayDate}
            progress={progress}
            dimmed={streaming.isActive}
          />
        }
      />
    </main>
  );
}
