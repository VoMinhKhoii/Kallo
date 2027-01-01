import { useLocale } from 'next-intl';
import {
  formatLocalizedCaloriesOrNA,
  formatMacroOrNA,
} from '@/components/logging/feed/format-inline-nutrition';
import { capitalizeFirst } from '@/lib/core/text/capitalize';

interface DishNutritionRowProps {
  name: string;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  calories: number | null;
}

export function DishNutritionRow({
  name,
  protein,
  carbs,
  fat,
  calories,
}: DishNutritionRowProps) {
  const locale = useLocale();
  return (
    <span className="@container block w-full font-sans-display text-base text-kallo-text leading-[1.45]">
      <span className="flex @[334px]:flex-row flex-col items-start justify-between @[334px]:gap-3 gap-1.5 py-1">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {capitalizeFirst(name)}
        </span>
        <span className="flex max-w-full shrink-0 flex-wrap items-center gap-x-1 gap-y-1 tabular-nums">
          <span className="grid grid-cols-3 gap-2 text-kallo-text-muted text-xs desk:text-sm desk:gap-1 desk:@[30rem]:gap-2">
            <span className="min-w-[47px] desk:min-w-11 desk:@[30rem]:min-w-14">
              P:{formatMacroOrNA(protein)}
            </span>
            <span className="min-w-[47px] desk:min-w-11 desk:@[30rem]:min-w-14">
              C:{formatMacroOrNA(carbs)}
            </span>
            <span className="min-w-[47px] desk:min-w-11 desk:@[30rem]:min-w-14">
              F:{formatMacroOrNA(fat)}
            </span>
          </span>
          <span className="min-w-[74px] desk:@[30rem]:min-w-22 whitespace-nowrap text-right">
            {formatLocalizedCaloriesOrNA(calories, locale)}
          </span>
        </span>
      </span>
    </span>
  );
}
