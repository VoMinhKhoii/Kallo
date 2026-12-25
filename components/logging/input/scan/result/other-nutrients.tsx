'use client';

import { useTranslations } from 'next-intl';
import { type ScanFood, valueFor } from '@/lib/domain/scan/food';
import { formatNutrient } from '@/lib/domain/scan/format';
import { SCAN_MICRONUTRIENT_DEFINITIONS } from '@/lib/domain/scan/nutrients';

/** Whether `food` lists anything beyond calories and the three macros. */
export function hasOtherNutrients(food: ScanFood): boolean {
  return SCAN_MICRONUTRIENT_DEFINITIONS.some(
    ({ key }) => food.values[key] !== null
  );
}

/**
 * What the amount card folds out under "Other nutrients": the nutrients for
 * the chosen amount, two to a row. What the source doesn't list is not shown:
 * unknown is not 0.
 */
export function ScanOtherNutrients({
  food,
  amount,
}: {
  food: ScanFood;
  amount: number;
}) {
  const t = useTranslations('logging');
  const rows = SCAN_MICRONUTRIENT_DEFINITIONS.flatMap((definition) => {
    const value = valueFor(food, definition.key, amount);
    return value === null ? [] : [{ ...definition, value }];
  });
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-2.5 pt-0.5 pb-3.5 font-sans-display text-sm">
      {rows.map(({ key, labelKey, unit, value }) => (
        <div key={key} className="flex min-w-0 items-baseline gap-2">
          <dt className="min-w-0 flex-1 truncate text-kallo-text-muted">
            {t(`ocrNutrients.${labelKey}`)}
          </dt>
          <dd className="shrink-0 text-kallo-text tabular-nums">
            {formatNutrient(value)}{' '}
            <span className="text-kallo-text-muted">{unit}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
