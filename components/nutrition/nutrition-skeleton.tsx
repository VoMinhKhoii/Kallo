'use client';

import { useTranslations } from 'next-intl';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
  COMPOSITION_KEYS,
} from '@/components/shared/nutrition/composition';
import { Bone } from '@/components/shared/placeholder/bones';
import { resolveInitialRange } from '@/lib/domain/nutrition/pattern/summary';
import type { NutritionRange } from '@/lib/domain/nutrition/types';
import { NutritionHeader } from './sections/nutrition-header';

const ignoreRange = () => {};

export function NutritionSkeleton({
  range = resolveInitialRange(),
}: {
  range?: NutritionRange;
}) {
  const t = useTranslations('nutrition');

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-4 pt-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-3 w-full max-w-2xl">
          <NutritionHeader
            disabled
            onRangeChange={ignoreRange}
            resolvedRange={range}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 sm:px-6 lg:px-8">
        <div
          role="status"
          aria-busy="true"
          aria-live="polite"
          aria-label={t('loading')}
          className="mx-auto flex max-w-2xl flex-col gap-7"
        >
          <section className="flex flex-col gap-3">
            <h2 className="font-medium text-[11px] text-kallo-text-muted uppercase tracking-[0.08em]">
              {t('cardTitle')} · {t('rhythm.completeDays')}
            </h2>
            <div className="rounded-[1.375rem] bg-card p-5 shadow-[0_10px_32px_rgba(44,36,22,0.05)]">
              <div className="flex h-9 items-start justify-between sm:h-12">
                <Bone className="h-7 w-40 sm:h-9" />
                <Bone className="h-2.5 w-20" />
              </div>
              <div className="mt-1.5 flex h-5 items-center">
                <Bone className="h-2.5 w-28" />
              </div>
              <Bone className="mt-4 h-[248px] w-full rounded-xl" />
              <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
                {COMPOSITION_KEYS.map((key) => {
                  const Icon = COMPOSITION_ICONS[key];
                  return (
                    <span
                      className="inline-flex items-center gap-1.5 text-[12px] text-kallo-text"
                      key={key}
                    >
                      <Icon
                        aria-hidden="true"
                        className="size-icon-small shrink-0"
                        style={{ color: COMPOSITION_COLORS[key] }}
                      />
                      {t(`macrosShort.${key}`)}
                      <Bone className="h-2.5 w-7" />
                    </span>
                  );
                })}
              </div>
              <p className="mt-4 border-kallo-border/50 border-t pt-3 text-[12px] text-kallo-text-muted leading-snug">
                {t('rhythm.completeDaysHint', {
                  allLabel: t('rhythm.loggedDays'),
                })}
              </p>
            </div>
          </section>

          {[0, 1].map((group) => (
            <section key={group} className="flex flex-col gap-3">
              <div className="flex h-4 items-center">
                <Bone className="h-2.5 w-20" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 6 }, (_, index) => (
                  <div
                    key={index}
                    className="rounded-2xl border border-kallo-border/60 bg-card p-3"
                  >
                    <div className="flex h-[18px] items-center justify-between">
                      <Bone className="h-2.5 w-16" />
                      <Bone className="h-2.5 w-8" />
                    </div>
                    <Bone className="mt-2 h-1" />
                    <div className="mt-2 flex h-[18px] items-center">
                      <Bone className="h-2.5 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
