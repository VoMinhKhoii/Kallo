'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';
import { CustomSelect } from '@/components/settings/chrome/custom-select';
import { SettingsRow } from '@/components/settings/chrome/group';
import { FormControl, FormField, FormItem } from '@/components/ui/form';
import { resolveRegional, WEEK_STARTS } from '@/lib/core/regional/regional';
import type { ProfileFormValues } from '@/lib/domain/settings/profile-form';
import { CountrySelect } from './country-select';

/** Country of origin and residence — profile-form fields on Preferences. */
export function RegionalRows() {
  const tOrigin = useTranslations('onboarding.origin');
  const t = useTranslations('settings.weekStart');
  const locale = useLocale();
  const form = useFormContext<ProfileFormValues>();
  const country = useWatch({
    control: form.control,
    name: 'countryOfResidence',
  });
  const countryStart = resolveRegional(locale, country).weekStart;

  return (
    <>
      <FormField
        control={form.control}
        name="countryOfOrigin"
        render={({ field }) => (
          <FormItem>
            <SettingsRow label={tOrigin('countryOfOrigin')}>
              <FormControl>
                <div className="w-full sm:w-64">
                  <CountrySelect
                    value={field.value}
                    onChange={field.onChange}
                  />
                </div>
              </FormControl>
            </SettingsRow>
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="countryOfResidence"
        render={({ field }) => (
          <FormItem>
            <SettingsRow label={tOrigin('countryOfResidence')}>
              <FormControl>
                <div className="w-full sm:w-64">
                  <CountrySelect
                    value={field.value}
                    onChange={field.onChange}
                  />
                </div>
              </FormControl>
            </SettingsRow>
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="weekStartsOn"
        render={({ field }) => (
          <FormItem>
            <SettingsRow label={t('label')}>
              <FormControl>
                <div className="w-full sm:w-64">
                  <CustomSelect
                    value={String(field.value ?? countryStart)}
                    onChange={(day) =>
                      field.onChange(
                        Number(day) === countryStart ? null : Number(day)
                      )
                    }
                    options={WEEK_STARTS.map((day) => ({
                      value: String(day),
                      label: t(`day${day}`),
                    }))}
                  />
                </div>
              </FormControl>
            </SettingsRow>
          </FormItem>
        )}
      />
    </>
  );
}
