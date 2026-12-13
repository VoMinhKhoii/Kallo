import { useLocale } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  formatLocalizedCaloriesOrNA,
  formatMacroOrNA,
} from '@/components/logging/feed/format-inline-nutrition';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
  COMPOSITION_KEYS,
  compositionFromGrams,
} from '@/components/shared/nutrition/composition';
import { CompositionBar } from '@/components/shared/nutrition/composition-bar';
import type { PersistedMeal } from '@/lib/actions/meals/types';

interface MealLegendProps {
  nutrition: Pick<
    PersistedMeal['nutrition'],
    'proteinG' | 'carbohydrateG' | 'fatG' | 'caloriesKcal'
  >;
  approximate?: boolean;
}

const labels = { protein: 'P', carbohydrate: 'C', fat: 'F' };
const iconWidth = 14;
const iconGap = 4;
const itemGap = 8;

export function MealLegend({ nutrition, approximate }: MealLegendProps) {
  const locale = useLocale();
  const row = useRef<HTMLDivElement>(null);
  const [iconsFit, setIconsFit] = useState(false);
  useLayoutEffect(() => {
    const legend = row.current;
    if (!legend || typeof ResizeObserver === 'undefined') return;
    const values = Array.from(legend.querySelectorAll('[data-legend-value]'));
    const measure = () => {
      const textWidth = values.reduce(
        (sum, value) => sum + value.getBoundingClientRect().width,
        0
      );
      const required =
        textWidth + COMPOSITION_KEYS.length * (iconWidth + iconGap + itemGap);
      setIconsFit(required <= legend.getBoundingClientRect().width);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(legend);
    for (const value of values) observer.observe(value);
    measure();
    return () => observer.disconnect();
  }, []);
  const grams = {
    protein: nutrition.proteinG,
    carbohydrate: nutrition.carbohydrateG,
    fat: nutrition.fatG,
  };
  const composition = compositionFromGrams(grams);
  const kcal = nutrition.caloriesKcal;
  return (
    <div className="mt-2 space-y-1.5 font-sans-display text-kallo-text tabular-nums">
      {composition.totalKcal > 0 && (
        <CompositionBar variant="compact" segments={composition.segments} />
      )}
      <div
        ref={row}
        className="flex flex-wrap items-center justify-between gap-y-1.5"
        style={{ columnGap: itemGap }}
      >
        {COMPOSITION_KEYS.map((key) => {
          const Icon = COMPOSITION_ICONS[key];
          return (
            <span
              key={key}
              className="inline-flex items-center whitespace-nowrap text-kallo-text-muted text-xs leading-tight"
              style={{ gap: iconGap }}
            >
              {iconsFit && (
                <Icon
                  aria-hidden="true"
                  size={iconWidth}
                  strokeWidth={key === 'fat' ? 2 : 1.5}
                  style={{ color: COMPOSITION_COLORS[key] }}
                />
              )}
              <span data-legend-value>
                {labels[key]} {formatMacroOrNA(grams[key])}
              </span>
            </span>
          );
        })}
        <span
          data-legend-value
          className="whitespace-nowrap text-right text-sm leading-[1.45]"
        >
          {approximate && kcal != null ? '≈ ' : ''}
          {formatLocalizedCaloriesOrNA(kcal, locale)}
        </span>
      </div>
    </div>
  );
}
