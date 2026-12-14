'use client';

import { useTranslations } from 'next-intl';
import { useAutoShareSetting } from '@/components/privacy/sharing-choice-provider';
import { SettingsRow } from '@/components/settings/chrome/group';
import { Switch } from '@/components/ui/switch';
import { useOptimisticPreference } from '@/hooks/settings/use-optimistic-preference';

/** Auto-share-to-circle preference as one row of the Privacy group. */
export function SharingRow() {
  const t = useTranslations('settings.sharing');
  const setting = useAutoShareSetting();
  const { enabled, isPending, onChange } = useOptimisticPreference({
    initialValue: setting.enabled,
    save: setting.setEnabled,
    errorMessage: t('error'),
  });

  return (
    <SettingsRow label={t('autoShareLabel')} description={t('autoShareHint')}>
      <Switch
        checked={enabled}
        onCheckedChange={onChange}
        disabled={isPending}
        aria-label={t('autoShareLabel')}
      />
    </SettingsRow>
  );
}
