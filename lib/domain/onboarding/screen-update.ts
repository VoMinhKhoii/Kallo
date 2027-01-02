import { weekStartOverride } from '@/lib/core/regional/regional';
import { ONBOARDING_TOTAL_STEPS } from '@/lib/domain/onboarding/constants';
import { hasSavedOnboardingProfileData } from '@/lib/domain/onboarding/progress';
import { floorSubmittedTarget } from '@/lib/domain/onboarding/tdee';
import { typedWeight } from '@/lib/domain/weight/typed-weight';

export interface ScreenUpdateOptions {
  /**
   * Whether this save moves the user through onboarding. The wizard's saves
   * do: they raise `onboardingStep` and stamp `onboardingCompletedAt` once the
   * last screen lands. An edit from Settings does NOT — it writes the step's
   * fields only, or saving cooking habits on a skipped onboarding would mark
   * it complete with no body metrics or targets behind it.
   */
  advance: boolean;
}

/**
 * The column update for one `POST /api/v1/onboarding/screen`: the step's own
 * fields that the payload carries (none for an empty "Skip"), plus — when [advance] — the
 * progress bump and the completion stamp. Pure, so the progress rules are
 * testable without a database.
 */
export function buildScreenUpdate(
  existing: Record<string, unknown> | null | undefined,
  step: number,
  data: Record<string, unknown>,
  { advance }: ScreenUpdateOptions
): Record<string, unknown> {
  const updateObj: Record<string, unknown> = {};
  // Only the keys the payload CARRIES are written: the wizard posts a whole
  // step, a Settings page posts just the fields it shows (body metrics
  // without a goal it never asked about), and an empty "Skip" writes none.
  const has = (key: string) => Object.hasOwn(data, key);
  const copy = (...keys: string[]) => {
    for (const key of keys) if (has(key)) updateObj[key] = data[key];
  };

  if (step === 1) {
    copy('countryOfOrigin', 'countryOfResidence', 'preferredLocale');
    const saved = { ...existing, ...data };
    if (has('weekStartsOn') || saved.weekStartsOn != null) {
      updateObj.weekStartsOn = weekStartOverride(
        saved.countryOfResidence as string | null,
        saved.weekStartsOn as number | null
      );
    }
  } else if (step === 2) {
    copy(
      'heightCm',
      'age',
      'biologicalSex',
      'activityLevel',
      'tdeeKcal',
      'goal',
      'carbSplit',
      'proteinTargetG',
      'carbsTargetG',
      'fatTargetG'
    );
    if (has('weightKg')) {
      Object.assign(updateObj, typedWeight(data.weightKg as number));
    }
    if (has('aggression')) {
      updateObj.aggression =
        data.aggression != null ? String(data.aggression) : null;
    }
    if (has('calorieTarget')) {
      // A payload without the sex, TDEE or split floors against the saved ones.
      const floored = floorSubmittedTarget({ ...existing, ...data });
      updateObj.calorieTarget = floored.calorieTarget;
      if (floored.macros) {
        updateObj.proteinTargetG = floored.macros.proteinG;
        updateObj.carbsTargetG = floored.macros.carbsG;
        updateObj.fatTargetG = floored.macros.fatG;
      }
    }
  } else if (step === 3) {
    copy(
      'oilUsage',
      'defaultRicePortion',
      'defaultProteinPortion',
      'brothConsumption'
    );
  }

  if (!advance) return updateObj;

  const existingStep = Number(existing?.onboardingStep ?? 0) || 0;
  const newStep = Math.max(existingStep, step);
  updateObj.onboardingStep = newStep;

  // Mark completion when all screens done
  const nextProfile = { ...existing, ...updateObj };
  if (
    newStep >= ONBOARDING_TOTAL_STEPS &&
    hasSavedOnboardingProfileData(nextProfile) &&
    !existing?.onboardingCompletedAt
  ) {
    updateObj.onboardingCompletedAt = new Date();
  }

  return updateObj;
}
