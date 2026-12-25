'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useStoredSharing } from '@/components/privacy/sharing-choice-provider';
import { SettingsRow } from '@/components/settings/chrome/group';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { Switch } from '@/components/ui/switch';
import { useAutoShareSetting } from '@/hooks/settings/use-auto-share-setting';

const PROBLEM_COPY = {
  stillOn: 'offFailed',
  stillOff: 'onFailed',
} as const;

export function SharingRow() {
  const t = useTranslations('settings.sharing');
  const { userId, enabled, adopt } = useStoredSharing();
  const { state, saving, checking, problem, change, recheck } =
    useAutoShareSetting({ userId, initialValue: enabled, onStored: adopt });

  const line =
    saving !== null ? (
      <span role="status" className="mt-1 block text-kallo-text-muted">
        {t(saving ? 'turningOn' : 'turningOff')}
      </span>
    ) : state === 'unknown' ? (
      <InlineRetry
        layout="adjacent"
        role="alert"
        className="mt-1 py-0"
        message={t('unknown')}
        actionLabel={t('checkAgain')}
        onRetry={recheck}
        isRetrying={checking}
      />
    ) : problem && problem !== 'unknown' ? (
      <span role="alert" className="mt-1 block text-kallo-error">
        {t(PROBLEM_COPY[problem])}
      </span>
    ) : null;

  let control: ReactNode = null;
  if (saving !== null) {
    control = (
      <Loader2
        aria-hidden
        className="mx-2 size-icon-inline animate-spin text-kallo-text-muted"
      />
    );
  } else if (state !== 'unknown') {
    control = (
      <Switch
        checked={state === 'on'}
        onCheckedChange={change}
        aria-label={t('autoShareLabel')}
      />
    );
  }

  return (
    <SettingsRow
      label={t('autoShareLabel')}
      description={
        <>
          {t('autoShareHint')}
          {line}
        </>
      }
    >
      {control}
    </SettingsRow>
  );
}
