'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { capitalizeFirst } from '@/lib/core/text/capitalize';
import { formatLocalizedNumber } from '@/lib/core/text/format-number';
import {
  amountMinusDisabled,
  type EditDish,
  isScalable,
  type MealEditDraft,
  removesOnMinus,
  servingsMinusDisabled,
  servingsOf,
  setDishGrams,
  stepAmount,
  stepServings,
} from '@/lib/domain/meals/meal-edit/meal-edit-draft';
import { formatEditAmount } from '@/lib/domain/meals/meal-edit/meal-edit-format';
import { formatServingTimes } from '@/lib/domain/meals/serving-ladder';
import { MealEditSizeRow } from './meal-edit-size-row';
import { MealEditStepperRow } from './meal-edit-stepper-row';

interface MealEditDishProps {
  draft: MealEditDraft;
  dish: EditDish;
  kcal: number | null;
  /** The dish the card opened the dialog onto: scrolled to on open. */
  openedOn: boolean;
  onDraft: (next: MealEditDraft) => void;
}

/**
 * One dish in the edit dialog: its name and calories, then Servings, Amount
 * and — when the pipeline pictured it in a vessel — Size. No ingredient rows:
 * a dish scales as one thing (the owner's ruling).
 */
export function MealEditDish({
  draft,
  dish,
  kcal,
  openedOn,
  onDraft,
}: MealEditDishProps) {
  const t = useTranslations('logging.mealEdit');
  const sectionRef = useRef<HTMLElement>(null);
  // It may sit below the first screenful, or tapping "≈ medium bowl" would
  // land on the summary.
  useEffect(() => {
    if (openedOn) sectionRef.current?.scrollIntoView({ block: 'start' });
  }, [openedOn]);
  const locale = useLocale();
  const named = { name: dish.name };
  const removes = removesOnMinus(draft, dish);
  const scalable = isScalable(dish);
  const times = formatServingTimes(servingsOf(dish), locale);

  return (
    <section ref={sectionRef} className="scroll-mt-4 font-sans-display">
      <div className="mx-0.5 mt-4 mb-1.5 flex items-baseline gap-3 text-sm">
        <h3 className="min-w-0 flex-1 truncate font-medium text-kallo-text">
          {capitalizeFirst(dish.name)}
        </h3>
        <span className="text-kallo-text-muted tabular-nums">
          {kcal == null ? '—' : `${formatLocalizedNumber(kcal, locale)} kcal`}
        </span>
      </div>
      <div className="divide-y divide-kallo-border overflow-hidden rounded-xl border border-kallo-border/60 bg-card px-3.5">
        <MealEditStepperRow
          label={t('servings')}
          value={times}
          minusRemoves={removes}
          minusLabel={
            removes ? t('removeDish', named) : t('lessServing', named)
          }
          plusLabel={t('moreServing', named)}
          onMinus={
            servingsMinusDisabled(draft, dish)
              ? undefined
              : () => onDraft(stepServings(draft, dish.key, -1))
          }
          onPlus={
            scalable
              ? () => onDraft(stepServings(draft, dish.key, 1))
              : undefined
          }
        />
        {scalable && dish.unit !== 'serving' && (
          <MealEditStepperRow
            label={t('amount')}
            value={formatEditAmount(dish.grams, dish.unit, locale)}
            minusLabel={t('lessAmount', named)}
            plusLabel={t('moreAmount', named)}
            onMinus={
              amountMinusDisabled(dish)
                ? undefined
                : () => onDraft(stepAmount(draft, dish.key, -1))
            }
            onPlus={() => onDraft(stepAmount(draft, dish.key, 1))}
          />
        )}
        {scalable && dish.vessel && (
          <MealEditSizeRow
            vessel={dish.vessel}
            grams={dish.grams}
            onChange={(grams) => onDraft(setDishGrams(draft, dish.key, grams))}
          />
        )}
      </div>
    </section>
  );
}
