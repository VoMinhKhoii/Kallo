'use client';

import { useLocale, useTranslations } from 'next-intl';
import { MealEditSummary } from '@/components/logging/feed/meal-edit/meal-edit-summary';
import {
  formatServingValue,
  servingPluralCount,
} from '@/lib/domain/meals/serving-ladder';
import {
  canStepScanAmount,
  formatSize,
  portionsFor,
  resolveScanAmount,
  type ScanAmount,
  type ScanPortion,
  stepScanAmount,
  withCustom,
  withPortion,
} from '@/lib/domain/scan/amount';
import { type ScanFood, valueFor } from '@/lib/domain/scan/food';
import { ScanAmountCard, type ScanPortionChoice } from './amount/card';
import { ScanCupRow } from './amount/cup-row';
import { ScanAmountInput } from './amount/input';
import { hasOtherNutrients, ScanOtherNutrients } from './other-nutrients';

/** Edit meal's summary for `food` at `amount`: the calories as one large
 *  figure, then the calorie-share bar and the macro legend. */
export function ScanSummary({
  food,
  amount,
}: {
  food: ScanFood;
  amount: number;
}) {
  return (
    <MealEditSummary
      totals={{
        kcal: valueFor(food, 'calories', amount),
        protein: valueFor(food, 'proteinGrams', amount),
        carbs: valueFor(food, 'carbsGrams', amount),
        fat: valueFor(food, 'fatGrams', amount),
      }}
    />
  );
}

/**
 * A scan result's content — the same for a barcode product, a read label and
 * a food typed by hand: Edit meal's summary, then the box of Portion, Amount
 * (with the cups for a drink's custom amount) and, when the food carries
 * them, its other nutrients folded into the same box.
 */
export function ScanResultBody({
  food,
  amount,
  disabled,
  onAmount,
}: {
  food: ScanFood;
  amount: ScanAmount;
  disabled: boolean;
  onAmount: (amount: ScanAmount) => void;
}) {
  const t = useTranslations('logging.scan');
  const locale = useLocale();
  const resolved = resolveScanAmount(amount, food);
  const { unit } = food;
  const sized = (size: number | null) =>
    size !== null && unit !== 'serving' ? formatSize(size, unit) : undefined;

  const choice = (portion: ScanPortion): ScanPortionChoice => {
    switch (portion) {
      case 'serving': {
        const size = sized(food.servingSize);
        return {
          value: portion,
          label: t('portionServing'),
          detail: size,
          display: size ? t('perServing', { size }) : t('portionServing'),
        };
      }
      case 'pack':
        return {
          value: portion,
          label: t('portionPack'),
          detail: sized(food.packageSize),
          display: t('portionPack'),
        };
      case 'custom':
        return {
          value: portion,
          label: t('portionCustom'),
          display: t('portionCustom'),
        };
    }
  };

  const count = (n: number, word: 'servings' | 'packs') => (
    <span className="whitespace-nowrap tabular-nums">
      <span>{formatServingValue(n, locale)}</span>{' '}
      {t(word, { count: servingPluralCount(n) })}
    </span>
  );
  const value =
    amount.portion === 'serving' ? (
      count(amount.servings, 'servings')
    ) : amount.portion === 'pack' ? (
      count(amount.packs, 'packs')
    ) : (
      <ScanAmountInput
        amount={Math.round(amount.custom)}
        unit={unit}
        label={t('amount')}
        disabled={disabled}
        onChange={(next) => onAmount(withCustom(amount, next))}
      />
    );

  return (
    <>
      <ScanSummary food={food} amount={resolved} />
      <ScanAmountCard
        choices={portionsFor(food).map(choice)}
        selected={amount.portion}
        onSelect={(portion) => onAmount(withPortion(amount, food, portion))}
        amount={value}
        canDecrease={canStepScanAmount(amount, food, -1)}
        canIncrease={canStepScanAmount(amount, food, 1)}
        onStep={(direction) =>
          onAmount(stepScanAmount(amount, food, direction))
        }
        cups={
          amount.portion === 'custom' && unit === 'ml' ? (
            <ScanCupRow
              ml={Math.round(amount.custom)}
              label={t('amount')}
              disabled={disabled}
              onChange={(ml) => onAmount(withCustom(amount, ml))}
            />
          ) : undefined
        }
        otherNutrients={
          hasOtherNutrients(food) ? (
            <ScanOtherNutrients food={food} amount={resolved} />
          ) : undefined
        }
        disabled={disabled}
      />
    </>
  );
}
