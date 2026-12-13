'use client';

import { useTranslations } from 'next-intl';
import {
  formatCaloriesOrNA,
  formatMacroOrNA,
} from '@/components/logging/feed/format-inline-nutrition';
import type { PersistedMealItemGroup } from '@/lib/actions/meals/types';
import type { NutritionValues } from '@/lib/ai/types/nutrition-values';
import {
  NUTRITION_ROW_KEYS,
  roundRowsToTotal,
} from '@/lib/domain/meals/rounded-rows';

export type MealFigures = Pick<
  NutritionValues,
  'caloriesKcal' | 'proteinG' | 'carbohydrateG' | 'fatG'
>;

/**
 * What the dish rows read from a meal. A saved meal is one; so is a meal
 * shown outside the feed (the public food pages), which has no ids, no
 * ingredients and no micronutrients to supply.
 */
export interface DishRowsMeal {
  mealItemGroups: (Pick<PersistedMealItemGroup, 'name' | 'order'> & {
    nutrition: MealFigures;
  })[];
}

/** Expanded details: per-dish macro rows plus the meal totals line. */
export function MealDetails({
  meal,
  totals,
}: {
  meal: DishRowsMeal;
  totals: MealFigures;
}) {
  const t = useTranslations('logging.persistedMealCard');
  const shown = roundRowsToTotal(
    meal.mealItemGroups.map((group) => group.nutrition),
    totals,
    NUTRITION_ROW_KEYS
  );
  return (
    <div className="mt-5 border-kallo-border border-t pt-4">
      <div className="mb-4 space-y-1">
        {meal.mealItemGroups.map((group, idx) => {
          const gProtein = formatMacroOrNA(shown[idx].proteinG);
          const gCarbs = formatMacroOrNA(shown[idx].carbohydrateG);
          const gFat = formatMacroOrNA(shown[idx].fatG);
          const gCal = formatCaloriesOrNA(shown[idx].caloriesKcal);
          return (
            <div
              key={`${group.order}-${group.name}`}
              className="flex items-center justify-between py-2 font-sans-display text-[13px]"
            >
              <span className="min-w-0 truncate font-medium text-kallo-text">
                {group.name}
              </span>
              <div className="flex shrink-0 items-center gap-3">
                <div className="flex gap-2 text-[10px] text-kallo-text-muted tabular-nums">
                  <span className="text-right">P:{gProtein}</span>
                  <span className="text-right">C:{gCarbs}</span>
                  <span className="text-right">F:{gFat}</span>
                </div>
                <span className="text-right font-bold text-kallo-text tabular-nums">
                  {gCal}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Totals */}
      <div className="border-kallo-border/50 border-t pt-3">
        <div className="flex items-center justify-between">
          <span className="font-bold font-sans-display text-[13px] text-kallo-text">
            {t('total')}
          </span>
          <div className="flex items-center gap-4">
            <span className="font-sans-display text-[11px] text-kallo-text-muted tabular-nums">
              P: {formatMacroOrNA(totals.proteinG)}
              {'  '}C: {formatMacroOrNA(totals.carbohydrateG)}
              {'  '}F: {formatMacroOrNA(totals.fatG)}
            </span>
            <span className="font-bold font-sans-display text-kallo-text tabular-nums">
              {formatCaloriesOrNA(totals.caloriesKcal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
