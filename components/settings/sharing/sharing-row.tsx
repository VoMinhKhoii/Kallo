'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';
import { useAutoShareSetting } from '@/components/privacy/sharing-choice-provider';
import { SettingsRow } from '@/components/settings/chrome/group';
import { Switch } from '@/components/ui/switch';

/** Auto-share-to-circle preference as one row of the Privacy group. */
export function SharingRow() {
  const t = useTranslations('settings.sharing');
  const { enabled, setEnabled } = useAutoShareSetting();
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const onChange = (checked: boolean) => {
    startTransition(async () => {
      try {
        await setEnabled(checked);
        router.refresh();
      } catch {
        toast.error(t('error'));
      }
    });
  };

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
