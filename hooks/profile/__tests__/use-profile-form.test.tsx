// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { useProfileForm } from '@/hooks/profile/use-profile-form';
import type { ProfileInput } from '@/lib/domain/settings/profile-form';

const save = vi.hoisted(() => vi.fn());
vi.mock('@/lib/domain/onboarding/actions', () => ({
  saveProfileSettings: save,
}));
vi.mock('@/hooks/settings/use-settings-dialog', () => ({
  useSettingsDialog: () => ({ show: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const profile: ProfileInput = {
  biologicalSex: 'male',
  weightKg: '70.00',
  heightCm: 175,
  age: 30,
  activityLevel: 'moderate',
  tdeeKcal: 2400,
  goal: 'maintaining',
  aggression: null,
  carbSplit: 'moderate_carb',
  calorieTarget: 2400,
  proteinTargetG: 120,
  carbsTargetG: 270,
  fatTargetG: 80,
  countryOfOrigin: 'Vietnam',
  countryOfResidence: 'Vietnam',
  weekStartsOn: null,
  oilUsage: 'normal',
  defaultRicePortion: 'medium',
  defaultProteinPortion: 'medium',
  brothConsumption: 'some',
};

beforeEach(() => {
  save.mockReset();
  save.mockResolvedValue({ success: true });
});

it('sends the weight only when the person changed it', async () => {
  const { result } = renderHook(() => useProfileForm(profile));
  const change = async (field: 'age' | 'weightKg', value: number) => {
    act(() =>
      result.current.form.setValue(field, value, { shouldDirty: true })
    );
    await act(() => result.current.onSubmit());
    await waitFor(() => expect(result.current.isPending).toBe(false));
  };

  await change('age', 31);
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ age: 31 }));
  expect(save.mock.lastCall?.[0]).not.toHaveProperty('weightKg');

  await change('weightKg', 69);
  expect(save.mock.lastCall?.[0]).toHaveProperty('weightKg', 69);

  await change('age', 32);
  expect(save.mock.lastCall?.[0]).not.toHaveProperty('weightKg');
});
