'use client';

import { useId, useState } from 'react';
import {
  OptionStrip,
  PlanRow,
  SettingsRow,
} from '@/components/shared/form-controls/form-controls';
import { MetricInput } from '@/components/shared/metric-input';
import { TargetCard } from '@/components/shared/nutrition/target-card';
import {
  MEAL_COUNTS,
  type ProteinGoal,
  proteinPerMeal,
  proteinRange,
  valid,
} from '@/lib/seo/tools/math';
import type { ToolUi } from '@/lib/seo/tools/types';
import { weightControl } from './fields';

const GOALS: ProteinGoal[] = ['health', 'muscle', 'cut'];

export function ProteinCalculator({
  ui,
  initialWeightKg,
  allowImperial,
  format,
}: {
  ui: ToolUi;
  initialWeightKg: number;
  allowImperial: boolean;
  format: (n: number, digits?: number) => string;
}) {
  // Weight is kept in kg whatever the view, like the other calculators, so a
  // unit switch never rounds an accepted weight out of range.
  const [kg, setKg] = useState<number | undefined>(initialWeightKg);
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric');
  const [goal, setGoal] = useState<ProteinGoal>('muscle');
  const [meals, setMeals] = useState<(typeof MEAL_COUNTS)[number]>(3);
  const [bodyFat, setBodyFat] = useState<number | undefined>(undefined);
  const imperial = allowImperial && units === 'imperial';
  const weight = weightControl(kg, setKg, imperial);
  const weightId = useId();
  const fatId = useId();
  const weightKg = valid(kg, 'weightKg');
  // Body fat is optional: empty means "not given", but a typed value outside
  // the limits withholds the result rather than quietly switching formulas.
  const fat = goal === 'cut' ? bodyFat : undefined;
  const fatPct = fat === undefined ? null : valid(fat, 'bodyFatPct');
  const range =
    weightKg === null || (fat !== undefined && fatPct === null)
      ? null
      : proteinRange({ weightKg, goal, bodyFatPct: fatPct });
  const meal = range && proteinPerMeal(range, meals);
  const grams = (g: number) => format(g, Number.isInteger(g) ? 0 : 1);

  const interval = (low: number, high: number) =>
    low === high ? grams(low) : `${grams(low)}–${grams(high)}`;

  return (
    <div className="@container">
      <TargetCard
        summary={
          <div aria-live="polite" aria-atomic="true">
            {range && meal ? (
              <>
                <p className="mb-1 text-[13px] text-kallo-text-muted">
                  {ui.protein}
                </p>
                <p className="font-semibold text-[40px] text-kallo-text tabular-nums leading-none tracking-tight">
                  {interval(range.lowG, range.highG)}{' '}
                  <span className="inline-block font-normal text-[15px] text-kallo-text-muted tracking-normal">
                    {ui.gramsPerDay}
                  </span>
                </p>
                <dl className="mt-4">
                  <dt className="text-[13px] text-kallo-text-muted">
                    {ui.proteinPerMeal}
                  </dt>
                  <dd className="mt-0.5 font-medium text-[15px] text-kallo-text tabular-nums">
                    {interval(meal.lowG, meal.highG)} g
                  </dd>
                </dl>
                <p className="mt-4 text-[13px] text-kallo-text-muted">
                  {format(range.lowPerKg, 1)}
                  {range.lowPerKg !== range.highPerKg &&
                    `–${format(range.highPerKg, 1)}`}{' '}
                  {range.basis === 'lean' ? ui.perKgLean : ui.perKgBody}
                </p>
              </>
            ) : (
              <p className="text-kallo-text-muted text-sm">{ui.fillIn}</p>
            )}
          </div>
        }
      >
        {allowImperial && (
          <PlanRow label={ui.units}>
            <OptionStrip
              label={ui.units}
              value={units}
              onChange={setUnits}
              options={[
                { value: 'metric', label: ui.metric },
                { value: 'imperial', label: ui.imperial },
              ]}
            />
          </PlanRow>
        )}
        <PlanRow label={ui.goal}>
          <OptionStrip
            label={ui.goal}
            onChange={setGoal}
            options={GOALS.map((g) => ({
              value: g,
              label: ui.proteinGoals[g],
            }))}
            value={goal}
          />
        </PlanRow>
        <SettingsRow label={ui.weight} htmlFor={weightId}>
          <MetricInput
            id={weightId}
            aria-label={`${ui.weight} (${weight.unit})`}
            value={weight.value}
            unit={weight.unit}
            onValueChange={weight.onChange}
          />
        </SettingsRow>
        {goal === 'cut' && (
          <SettingsRow
            label={ui.bodyFat}
            htmlFor={fatId}
            description={ui.optional}
          >
            <MetricInput
              id={fatId}
              aria-label={`${ui.bodyFat} (%, ${ui.optional})`}
              unit="%"
              value={bodyFat}
              onValueChange={setBodyFat}
            />
          </SettingsRow>
        )}
        <PlanRow label={ui.mealsPerDay}>
          <OptionStrip
            label={ui.mealsPerDay}
            onChange={setMeals}
            options={MEAL_COUNTS.map((n) => ({ value: n, label: String(n) }))}
            value={meals}
          />
        </PlanRow>
      </TargetCard>
    </div>
  );
}
