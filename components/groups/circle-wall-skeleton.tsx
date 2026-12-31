'use client';

import { useTranslations } from 'next-intl';
import { Bone, LegendBones } from '@/components/shared/placeholder/bones';

const MEAL_WIDTHS = ['w-4/5', 'w-3/5', 'w-2/3'];

export function CircleWallSkeleton() {
  const t = useTranslations('groups.wall');
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('loading')}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex h-10 items-center gap-2.5 px-1 md:h-12 md:px-4">
        <span className="hidden h-px flex-1 bg-kallo-border md:block" />
        <Bone className="h-3 w-14 md:h-2.5" />
        <span className="hidden h-px flex-1 bg-kallo-border md:block" />
      </div>
      <div className="overflow-hidden rounded-2xl bg-card md:rounded-none md:bg-transparent">
        {MEAL_WIDTHS.map((width) => (
          <div
            key={width}
            className="flex gap-3 border-kallo-border border-b p-4 last:border-b-0"
          >
            <Bone className="size-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="mb-[3px] flex h-[22px] items-center gap-2">
                <Bone className="h-3 w-24" />
                <Bone className="h-3 w-10" />
              </div>
              <div className="flex h-[22px] items-center">
                <Bone className={`h-3 ${width}`} />
              </div>
              <Bone className="mt-2.5 h-1.5 w-full" />
              <LegendBones className="mt-1 h-[22px]" kcal="leading" />
              <div className="mt-2.5 flex h-5 items-center gap-6">
                <Bone className="size-[18px]" />
                <Bone className="size-[18px]" />
                <Bone className="h-2.5 w-20" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
