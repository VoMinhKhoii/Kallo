'use client';

import { useState } from 'react';
import {
  bmi,
  bmiBand,
  bmiDisplay,
  ftInToCm,
  kgToLb,
  lbToKg,
  normalWeightRange,
  singaporeBmiRisk,
  valid,
} from '@/lib/seo/tools/math';
import type { ToolUi } from '@/lib/seo/tools/types';
import { BodyFields, type BodyState, useBody } from './body-fields';
import { NumberField, weightControl } from './fields';
import { NoResult, Result } from './result';

export function BmiCalculator({
  ui,
  initial,
  allowImperial,
  asiaFirst,
  format,
}: {
  ui: ToolUi;
  initial: BodyState;
  allowImperial: boolean;
  /** Vietnamese readers come for the Asian bands; show those first there. */
  asiaFirst: boolean;
  format: (n: number, digits?: number) => string;
}) {
  const state = useBody(initial);
  const lb = allowImperial && state.units === 'imperial';
  const [typedLb, setTypedLb] = useState<number>();
  const input = weightControl(
    state.body.weightKg,
    (weightKg) => state.setBody({ ...state.body, weightKg }),
    lb
  );
  const enteredWeight = lb ? (typedLb ?? input.value) : input.value;
  const weightKg = valid(
    lb && enteredWeight !== undefined ? lbToKg(enteredWeight) : enteredWeight,
    'weightKg'
  );
  const { ft, inch } = state.ftIn;
  const heightCm = valid(
    lb && ft !== undefined ? ftInToCm(ft, inch ?? 0) : state.body.heightCm,
    'heightCm'
  );
  const value =
    weightKg !== null && heightCm !== null ? bmi(weightKg, heightCm) : null;
  const weight = (kg: number) =>
    lb ? `${format(kgToLb(kg))} lb` : `${format(kg, 1)} kg`;
  const standards = (
    asiaFirst ? (['asia', 'who'] as const) : (['who', 'asia'] as const)
  ).map((s) => ({
    s,
    name: s === 'who' ? ui.standardWho : ui.standardAsia,
  }));

  return (
    <div>
      <BodyFields
        allowImperial={allowImperial}
        state={state}
        ui={ui}
        weightField={
          <NumberField
            label={ui.weight}
            unit={input.unit}
            value={enteredWeight}
            onChange={(amount) => {
              setTypedLb(lb ? amount : undefined);
              input.onChange(amount);
            }}
          />
        }
        withActivity={false}
        withAge={false}
        withSex={false}
      />
      {value === null || !heightCm ? (
        <NoResult text={ui.fillIn} />
      ) : (
        <Result
          label={ui.bmi}
          rows={[
            ...standards.flatMap(({ s, name }) => {
              const [lo, hi] = normalWeightRange(heightCm, s);
              return [
                { label: name, value: ui.bands[bmiBand(value, s)] },
                {
                  label: `${ui.normalRange} (${name})`,
                  value: `${weight(lo)}–${weight(hi)}`,
                },
              ];
            }),
            { label: ui.korea, value: ui.bands[bmiBand(value, 'asia')] },
            { label: ui.malaysia, value: ui.bands[bmiBand(value, 'malaysia')] },
            {
              label: ui.singapore,
              value: ui.singaporeRisk[singaporeBmiRisk(value)],
            },
          ]}
          value={bmiDisplay(value, format)}
        />
      )}
    </div>
  );
}
