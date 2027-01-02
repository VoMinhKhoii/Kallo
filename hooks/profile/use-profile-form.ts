'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useTransition } from 'react';
import { type FieldErrors, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useSettingsDialog } from '@/hooks/settings/use-settings-dialog';
import { saveProfileSettings } from '@/lib/domain/onboarding/actions';
import {
  bodyMetricsMessages,
  cookingHabitsSchema,
  countrySchema,
  createBodyMetricsSchema,
} from '@/lib/domain/onboarding/schemas';
import {
  calcBMR,
  calcDailyTargets,
  calcTDEE,
} from '@/lib/domain/onboarding/tdee';
import {
  buildDefaultValues,
  PAGE_FOR_FIELD,
  type ProfileFormValues,
  profileGoalSchema,
  type ProfileInput,
  weekStartSettingSchema,
} from '@/lib/domain/settings/profile-form';

export function useProfileForm(profile: ProfileInput) {
  const t = useTranslations('settings');
  const tValidation = useTranslations('validation.bodyMetrics');
  const [isPending, startTransition] = useTransition();
  const saving = useRef(false);
  const router = useRouter();
  const settings = useSettingsDialog();

  const defaultValues = useMemo(() => buildDefaultValues(profile), [profile]);

  const localizedProfileSchema = useMemo(
    () =>
      createBodyMetricsSchema(bodyMetricsMessages(tValidation))
        .merge(profileGoalSchema)
        .merge(countrySchema)
        .merge(weekStartSettingSchema)
        .merge(cookingHabitsSchema),
    [tValidation]
  );

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(localizedProfileSchema),
    defaultValues,
    mode: 'onBlur',
  });
  const { dirtyFields } = form.formState;

  useEffect(() => {
    form.reset(defaultValues, { keepDirtyValues: true });
  }, [form, defaultValues]);

  function handleCancel() {
    form.reset(defaultValues);
  }

  function handleInvalid(errors: FieldErrors<ProfileFormValues>) {
    const firstField = Object.keys(errors)[0] as
      keyof ProfileFormValues | undefined;
    if (firstField) settings.show(PAGE_FOR_FIELD[firstField]);
    toast.error(t('profilePanel.invalidError'));
  }

  function handleSave(values: ProfileFormValues) {
    if (saving.current) return;
    saving.current = true;
    const bmr = calcBMR({
      biologicalSex: values.biologicalSex,
      weightKg: values.weightKg,
      heightCm: values.heightCm,
      age: values.age,
      activityLevel: values.activityLevel,
    });
    const tdee = calcTDEE(bmr, values.activityLevel);
    const macros = calcDailyTargets(
      tdee,
      values.goal,
      values.aggression,
      values.carbSplit,
      values.biologicalSex
    );

    startTransition(async () => {
      try {
        await saveProfileSettings({
          ...(dirtyFields.weightKg && { weightKg: values.weightKg }),
          heightCm: values.heightCm,
          age: values.age,
          biologicalSex: values.biologicalSex,
          activityLevel: values.activityLevel,
          tdeeKcal: tdee,
          goal: values.goal,
          aggression: values.aggression,
          carbSplit: values.carbSplit,
          calorieTarget: macros.calories,
          proteinTargetG: macros.proteinG,
          carbsTargetG: macros.carbsG,
          fatTargetG: macros.fatG,
          countryOfOrigin: values.countryOfOrigin,
          countryOfResidence: values.countryOfResidence,
          weekStartsOn: values.weekStartsOn,
          oilUsage: values.oilUsage,
          defaultRicePortion: values.defaultRicePortion,
          defaultProteinPortion: values.defaultProteinPortion,
          brothConsumption: values.brothConsumption,
        });
        form.reset(values);
        toast.success(t('saved'));
        router.refresh();
      } catch {
        toast.error(t('profilePanel.saveError'));
      } finally {
        saving.current = false;
      }
    });
  }

  return {
    form,
    isPending,
    onSubmit: form.handleSubmit(handleSave, handleInvalid),
    handleCancel,
  };
}
