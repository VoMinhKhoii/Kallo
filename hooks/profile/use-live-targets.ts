'use client';

import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import {
  calcBMR,
  calcDailyTargets,
  calcTDEE,
} from '@/lib/domain/onboarding/tdee';
import type {
  ActivityLevel,
  MacroTargets,
} from '@/lib/domain/onboarding/types';

export interface LiveTargets {
  goal: string;
  aggression: number | null;
  carbSplit: string;
  allMetricsFilled: boolean;
  tdee: number | null;
  targetCalories: number;
  macros: MacroTargets | null;
  pendingTarget: number | null;
}

export function useLiveTargets(): LiveTargets {
  const biologicalSex = useWatch({ name: 'biologicalSex' });
  const weightKg = useWatch({ name: 'weightKg' });
  const heightCm = useWatch({ name: 'heightCm' });
  const age = useWatch({ name: 'age' });
  const activityLevel = useWatch({ name: 'activityLevel' });
  const goal = useWatch({ name: 'goal' });
  const aggression = useWatch({ name: 'aggression' });
  const carbSplit = useWatch({ name: 'carbSplit' });

  const allMetricsFilled = !!(
    biologicalSex &&
    weightKg &&
    heightCm &&
    age &&
    activityLevel
  );

  const tdee = useMemo(() => {
    if (!allMetricsFilled) return null;
    const bmr = calcBMR({
      biologicalSex,
      weightKg,
      heightCm,
      age,
      activityLevel: activityLevel as ActivityLevel,
    });
    return calcTDEE(bmr, activityLevel as ActivityLevel);
  }, [biologicalSex, weightKg, heightCm, age, activityLevel, allMetricsFilled]);

  const finalTargets = useMemo(() => {
    if (tdee === null) return null;
    return calcDailyTargets(tdee, goal, aggression, carbSplit, biologicalSex);
  }, [tdee, goal, aggression, carbSplit, biologicalSex]);

  const targetCalories = finalTargets?.calories ?? 0;
  const macros = finalTargets;

  const pendingTarget = tdee === null ? null : Math.round(targetCalories);

  return {
    goal,
    aggression,
    carbSplit,
    allMetricsFilled,
    tdee,
    targetCalories,
    macros,
    pendingTarget,
  };
}
