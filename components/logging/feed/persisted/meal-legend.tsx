import { useLocale } from 'next-intl';
import {
  COMPOSITION_COLORS,
  COMPOSITION_ICONS,
  COMPOSITION_KEYS,
  compositionFromGrams,
} from '@/components/shared/nutrition/composition';
import { CompositionBar } from '@/components/shared/nutrition/composition-bar';
import type { PersistedMeal } from '@/lib/actions/meals/types';
import {
  formatCaloriesOrNA,
  formatMacroOrNA,
} from '../format-inline-nutrition';

interface MealLegendProps {
  nutrition: Pick<
    PersistedMeal['nutrition'],
    'proteinG' | 'carbohydrateG' | 'fatG' | 'caloriesKcal'
  >;
  approximate?: boolean;
}

const labels = { protein: 'P', carbohydrate: 'C', fat: 'F' };

export function MealLegend({ nutrition, approximate }: MealLegendProps) {
  const locale = useLocale();
  const grams = {
    protein: nutrition.proteinG,
    carbohydrate: nutrition.carbohydrateG,
    fat: nutrition.fatG,
  };
  const composition = compositionFromGrams(grams);
  const kcal = nutrition.caloriesKcal;
  return (
    <div className="@container mt-2 space-y-1.5 font-sans-display text-kallo-text tabular-nums">
      {composition.totalKcal > 0 && (
        <CompositionBar variant="compact" segments={composition.segments} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        {COMPOSITION_KEYS.map((key) => {
          const Icon = COMPOSITION_ICONS[key];
          return (
            <span
              key={key}
              className="inline-flex items-center gap-1 whitespace-nowrap text-kallo-text-muted text-xs leading-tight"
            >
              <Icon
                aria-hidden="true"
                className="size-3.5"
                strokeWidth={key === 'fat' ? 2 : 1.5}
                style={{ color: COMPOSITION_COLORS[key] }}
              />
              {labels[key]} {formatMacroOrNA(grams[key])}
            </span>
          );
        })}
        <span className="@max-[17.5rem]:order-first @max-[17.5rem]:w-full whitespace-nowrap text-right text-base leading-[1.45]">
          {approximate && kcal != null ? '≈ ' : ''}
          {formatCaloriesOrNA(kcal, locale)}
        </span>
      </div>
    </div>
  );
}
