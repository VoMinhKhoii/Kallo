'use client';

import { useTranslations } from 'next-intl';
import { Bone } from '@/components/shared/placeholder/bones';

export function ProgressStorySkeleton() {
  const t = useTranslations('dashboard');

  return (
    <section
      aria-busy="true"
      aria-label={t('loadingWeightTrend')}
      className="flex min-h-[320px] flex-col gap-3 rounded-2xl border border-kallo-border/60 bg-card p-4 shadow-kallo-text/[0.03] shadow-sm xl:h-full xl:min-h-0"
    >
      <div className="flex h-11 items-center justify-between gap-3">
        <Bone className="h-8 w-32" />
        <Bone className="h-9 w-28 rounded-xl" />
      </div>
      <Bone className="h-[220px] shrink-0 rounded-xl xl:h-auto xl:min-h-0 xl:flex-1" />
    </section>
  );
}
