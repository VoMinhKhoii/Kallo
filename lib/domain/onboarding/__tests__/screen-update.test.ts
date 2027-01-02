import { describe, expect, it } from 'vitest';
import { buildScreenUpdate } from '@/lib/domain/onboarding/screen-update';

const cooking = {
  oilUsage: 'normal',
  defaultRicePortion: 'medium',
  defaultProteinPortion: 'medium',
  brothConsumption: 'some',
};

describe('buildScreenUpdate', () => {
  it('advancing the last screen raises the step and stamps completion', () => {
    const update = buildScreenUpdate({ onboardingStep: 0 }, 3, cooking, {
      advance: true,
    });
    expect(update).toMatchObject({ ...cooking, onboardingStep: 3 });
    expect(update.onboardingCompletedAt).toBeInstanceOf(Date);
  });

  it('a Settings edit writes the fields and leaves progress alone', () => {
    // A user who skipped onboarding saving their cooking habits from
    // Settings: no body, no targets — this must not read as "completed".
    const update = buildScreenUpdate({ onboardingStep: 0 }, 3, cooking, {
      advance: false,
    });
    expect(update).toEqual(cooking);
  });

  it('never lowers the step or re-stamps a finished profile', () => {
    const completedAt = new Date('2026-01-01');
    const update = buildScreenUpdate(
      { onboardingStep: 3, onboardingCompletedAt: completedAt },
      1,
      { countryOfOrigin: 'Vietnam' },
      { advance: true }
    );
    expect(update.onboardingStep).toBe(3);
    expect(update).not.toHaveProperty('onboardingCompletedAt');
  });

  it('a wizard Skip advances without writing fields', () => {
    expect(
      buildScreenUpdate({ onboardingStep: 1 }, 2, {}, { advance: true })
    ).toEqual({ onboardingStep: 2 });
  });

  it('stores no week start that the country already gives', () => {
    const save = (existing: object, data: object) =>
      buildScreenUpdate({ ...existing }, 1, { ...data }, { advance: false })
        .weekStartsOn;
    const moved = { countryOfResidence: 'United Kingdom', weekStartsOn: 1 };
    expect(save({ countryOfResidence: 'US' }, moved)).toBeNull();
    expect(save({ countryOfResidence: 'US' }, { weekStartsOn: 1 })).toBe(1);
    expect(save({ countryOfResidence: 'US' }, { weekStartsOn: 0 })).toBeNull();

    const olderApp = { countryOfResidence: 'United Kingdom' };
    const chosen = { countryOfResidence: 'US', weekStartsOn: 1 };
    expect(save(chosen, olderApp)).toBeNull();
    expect(save(chosen, { countryOfOrigin: 'Vietnam' })).toBe(1);
    expect(save({ countryOfResidence: 'US' }, olderApp)).toBeUndefined();
  });

  it('an empty Settings edit writes nothing', () => {
    expect(
      buildScreenUpdate({ onboardingStep: 1 }, 2, {}, { advance: false })
    ).toEqual({});
  });

  it('writes only the step fields the payload carries', () => {
    // The Settings body page posts its own fields: no goal, no targets, and
    // above all no 500 kcal floor written over a target it never sent.
    const update = buildScreenUpdate(
      { onboardingStep: 3 },
      2,
      { weightKg: 70, heightCm: 172, age: 29, biologicalSex: 'male' },
      { advance: false }
    );
    expect(update).toEqual({
      weightKg: expect.anything(),
      weightTypedAt: expect.anything(),
      heightCm: 172,
      age: 29,
      biologicalSex: 'male',
    });
  });

  it('a full step-2 payload still maps aggression and the calorie floor', () => {
    const update = buildScreenUpdate(
      {},
      2,
      { goal: 'maintaining', aggression: null, calorieTarget: 300 },
      { advance: false }
    );
    expect(update).toEqual({
      goal: 'maintaining',
      aggression: null,
      calorieTarget: 500,
    });
  });

  it('floors a low target by the saved sex and TDEE and re-derives macros', () => {
    // An older build floored at 500 kcal; the server raises it to 1,200.
    const update = buildScreenUpdate(
      { biologicalSex: 'female', tdeeKcal: 1600, carbSplit: 'moderate_carb' },
      2,
      {
        calorieTarget: 720,
        proteinTargetG: 54,
        carbsTargetG: 63,
        fatTargetG: 28,
      },
      { advance: false }
    );
    expect(update).toEqual({
      calorieTarget: 1200,
      proteinTargetG: 90,
      carbsTargetG: 105,
      fatTargetG: 47,
    });
  });
});
