'use client';

import { useTranslations } from 'next-intl';
import { Bone } from '@/components/shared/placeholder/bones';
import { HeatmapSkeleton } from './progress/progress-section-skeleton';
import { ProgressStorySkeleton } from './progress/progress-story-skeleton';
import { SECTION_TITLE } from './section-title';
import { TodayDockSkeleton } from './today/today-dock-skeleton';

export function DashboardSkeleton() {
  const t = useTranslations('dashboard');

  return (
    <main
      aria-busy="true"
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-kallo-surface/30 font-sans-display dark:bg-transparent"
    >
      <div className="min-h-full px-4 pt-1 pb-6 sm:px-5 sm:py-4 lg:px-8 xl:flex xl:flex-col xl:py-3 xl:pb-3">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col xl:min-h-0 xl:flex-1">
          <div className="hidden h-12 items-center justify-between rounded-2xl border border-kallo-border/70 bg-card px-3 md:mb-6 md:flex">
            <Bone className="h-3 w-56" />
            <Bone className="size-8 rounded-xl" />
          </div>
          <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-rows-[minmax(240px,268px)_minmax(260px,1fr)_auto]">
            <section className="flex min-h-0 flex-col gap-1.5">
              <span className={SECTION_TITLE}>{t('today')}</span>
              <div className="xl:min-h-0 xl:flex-1">
                <TodayDockSkeleton />
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-1.5 xl:min-h-0">
              <div className="flex items-center justify-between gap-3">
                <span className={SECTION_TITLE}>{t('progress')}</span>
                <span className="font-medium text-kallo-text-muted text-xs">
                  {t('ranges.days', { count: 30 })}
                </span>
              </div>
              <div className="xl:min-h-0 xl:flex-1">
                <ProgressStorySkeleton />
              </div>
            </section>

            <section className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <span className={SECTION_TITLE}>{t('consistency')}</span>
                <Bone className="h-2.5 w-14" />
              </div>
              <div className="rounded-2xl border border-kallo-border/60 bg-card p-4 shadow-kallo-text/[0.03] shadow-sm">
                <HeatmapSkeleton range="90d" />
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
