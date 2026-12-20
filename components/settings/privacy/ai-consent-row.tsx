'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAiConsent } from '@/components/privacy/ai-consent-provider';
import { SettingsRow } from '@/components/settings/chrome/group';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { Switch } from '@/components/ui/switch';

export function AiConsentRow() {
  const t = useTranslations('settings.aiConsent');
  const { setting } = useAiConsent();
  const { state, revoking, checking, problem } = setting;
  const unknown = state === 'unknown';

  const line = revoking ? (
    <span
      role="status"
      className="mt-1 flex items-center gap-1.5 text-kallo-text-muted"
    >
      <Loader2 aria-hidden className="size-3.5 animate-spin" />
      {t('turningOff')}
    </span>
  ) : unknown ? (
    <InlineRetry
      layout="adjacent"
      role="alert"
      className="mt-1 py-0"
      message={t('unknown')}
      actionLabel={t('checkAgain')}
      onRetry={setting.recheck}
      isRetrying={checking}
    />
  ) : problem === 'stillOn' ? (
    <span role="alert" className="mt-1 block text-kallo-error">
      {t('offFailed')}
    </span>
  ) : null;

  return (
    <SettingsRow
      label={t('label')}
      description={
        <>
          {t('hint')}
          {line}
        </>
      }
    >
      {!unknown && (
        <Switch
          checked={state === 'on' && !revoking}
          onCheckedChange={(checked) =>
            checked ? setting.turnOn() : setting.turnOff()
          }
          disabled={revoking}
          aria-label={t('label')}
        />
      )}
    </SettingsRow>
  );
}
