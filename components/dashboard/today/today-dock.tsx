'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { GaugeStrip } from '@/components/shared/gauge/gauge-strip';
import type { MealEntry, NutritionData } from '@/lib/core/types/dashboard';
import { cn } from '@/lib/core/ui/cn';
import { DOCK_MACRO_CAP } from '@/lib/core/ui/gauge-strip-layout';

import type { Goal } from '@/lib/domain/onboarding/types';
import { MealList } from './meal-list';

interface TodayDockProps {
  nutrition: NutritionData;
  meals: MealEntry[];
  /** Which direction the user counts — the dial's headline follows it. */
  goal: Goal | null;
  /** True while the input bar is streaming an analysis — the card leans in. */
  isStreaming?: boolean;
}

export function TodayDock({
  nutrition,
  meals,
  goal,
  isStreaming = false,
}: TodayDockProps) {
  const t = useTranslations('dashboard');
  const current = {
    protein: nutrition.protein.current,
    carbohydrate: nutrition.carbs.current,
    fat: nutrition.fat.current,
  };
  const target = {
    protein: nutrition.protein.target,
    carbohydrate: nutrition.carbs.target,
    fat: nutrition.fat.target,
  };

  return (
    <motion.section
      animate={{ opacity: 1, y: 0 }}
      aria-label={t('today')}
      className={cn(
        'flex min-h-0 flex-col gap-5 transition-[border-color,box-shadow] duration-200 md:gap-4 md:rounded-2xl md:border md:border-kallo-border/60 md:bg-card md:p-4 md:shadow-kallo-text/[0.03] md:shadow-sm md:hover:border-kallo-accent/50 md:hover:shadow-kallo-text/[0.06] md:hover:shadow-md @[650px]/home:grid @[650px]/home:h-full @[650px]/home:grid-cols-[minmax(322px,44%)_minmax(0,1fr)] @[650px]/home:gap-5 @[650px]/home:overflow-hidden',
        isStreaming && 'md:border-kallo-accent/60'
      )}
      initial={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.45 }}
    >
      <div
        className="flex min-w-0 items-center justify-center"
        data-testid="gauge-layout"
      >
        <GaugeStrip
          calories={{
            current: nutrition.calories.current,
            target: nutrition.calories.target,
          }}
          current={current}
          goal={goal}
          macroCap={DOCK_MACRO_CAP}
          // Phones lead with the Flutter Today layout: a full-width calorie
          // dial over the three macros.
          stackOnPhone
          target={target}
        />
      </div>

      {/* The meals behind those numbers. A hairline separates them: horizontal
          when stacked, vertical when the list sits beside the dials. */}
      <div className="min-h-0 border-kallo-border/50 md:border-t md:pt-4 @[650px]/home:overflow-hidden @[650px]/home:border-t-0 @[650px]/home:border-l @[650px]/home:pt-0 @[650px]/home:pl-5">
        <MealList meals={meals} />
      </div>
    </motion.section>
  );
}
