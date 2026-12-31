'use client';

import { useTranslations } from 'next-intl';
import { Bone, LegendBones } from '@/components/shared/placeholder/bones';
import { GaugeStripBones } from '@/components/shared/placeholder/gauge-strip-bones';
import { DOCK_MACRO_CAP } from '@/lib/core/ui/gauge-strip-layout';
import { sizeAtCap } from '@/lib/core/ui/gauge-strip-metrics';

const NAME_WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2'];

export function TodayDockSkeleton() {
  const t = useTranslations('dashboard');

  return (
    <div
      aria-busy="true"
      aria-label={t('todayLoading')}
      className="flex min-h-0 flex-col gap-5 md:gap-4 md:rounded-2xl md:border md:border-kallo-border/60 md:bg-card md:p-4 md:shadow-kallo-text/[0.03] md:shadow-sm xl:grid xl:h-full xl:grid-cols-[44%_minmax(0,1fr)] xl:gap-5 xl:overflow-hidden"
      role="status"
    >
      <div className="flex min-w-0 items-center justify-center">
        <div className="w-full md:hidden">
          <GaugeStripBones sizes={sizeAtCap(DOCK_MACRO_CAP, true)} />
        </div>
        <div className="hidden w-full md:block">
          <GaugeStripBones sizes={sizeAtCap(DOCK_MACRO_CAP)} />
        </div>
      </div>

      <div className="min-h-0 border-kallo-border/50 md:border-t md:pt-4 xl:overflow-hidden xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="font-semibold text-[17px] text-kallo-text md:font-medium md:text-[11px] md:text-kallo-text-muted md:uppercase md:tracking-[0.3px]">
            {t('recentMeals')}
          </span>
          <Bone className="h-2.5 w-14" />
        </div>
        <div className="flex flex-col divide-y divide-kallo-border/50 rounded-2xl bg-card px-4 md:rounded-none md:bg-transparent md:px-0">
          {NAME_WIDTHS.map((width) => (
            <div className="flex flex-col gap-1 py-3" key={width}>
              <div className="flex h-[22px] items-center justify-between gap-3">
                <Bone className={`h-3 ${width}`} />
                <Bone className="h-2.5 w-10" />
              </div>
              <div className="flex h-6 items-center">
                <Bone className="h-3 w-16" />
              </div>
              <Bone className="mt-1 h-1.5 w-full" />
              <LegendBones className="mt-1 h-4" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
