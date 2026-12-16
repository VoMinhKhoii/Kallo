'use client';

import { useTranslations } from 'next-intl';
import { DishNutritionRow } from '@/components/logging/feed/meal-card/dish-nutrition-row';
import { MealEntryItem } from '@/components/logging/feed/meal-entry/meal-entry-item';
import { PortionAssumptionLine } from '@/components/logging/feed/meal-entry/portion/portion-assumption-line';
import type { MacroBreakdown, MealItem } from '@/lib/core/types/meal';
import { MACRO_KEYS, roundRowsToTotal } from '@/lib/domain/meals/rounded-rows';

interface MealEntryDetailsProps {
  items: MealItem[];
  totals: MacroBreakdown;
  showTotal: boolean;
  /** Opens the edit dialog onto this dish; undefined once the meal is saved. */
  onOpen?: (itemId: string) => void;
}

/**
 * The opened body of an unsaved card: each dish (a button into the edit
 * dialog while unsaved), its portion line, and the Total row.
 */
export function MealEntryDetails({
  items,
  totals,
  showTotal,
  onOpen,
}: MealEntryDetailsProps) {
  const t = useTranslations('logging.mealEntry');
  const shown = roundRowsToTotal(
    items.map((item) => item.macros),
    totals,
    MACRO_KEYS
  );
  return (
    <div className="mt-3 border-kallo-border/50 border-t pt-3">
      <div className={showTotal ? 'mb-3' : undefined}>
        {items.map((item, idx) => (
          <div key={item.id}>
            <MealEntryItem
              item={{ ...item, macros: shown[idx] }}
              index={idx}
              onOpen={onOpen && (() => onOpen(item.id))}
            />
            {onOpen && item.vessel && (
              <PortionAssumptionLine
                vessel={item.vessel}
                grams={item.quantity}
                onClick={() => onOpen(item.id)}
              />
            )}
          </div>
        ))}
      </div>

      {showTotal && (
        <div className="border-kallo-border/50 border-t pt-2">
          <DishNutritionRow name={t('total')} {...totals} />
        </div>
      )}
    </div>
  );
}
