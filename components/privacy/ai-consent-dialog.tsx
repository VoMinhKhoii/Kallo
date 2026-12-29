'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { choiceButton, ChoiceDialog } from '@/components/privacy/choice-dialog';
import { Button } from '@/components/ui/button';
import type { AiConsentNoticeState } from '@/hooks/privacy/use-ai-consent-controller';
import { Link } from '@/i18n/navigation';

export function AiConsentDialog({
  notice,
  onContinue,
  onNotNow,
}: {
  notice: AiConsentNoticeState;
  onContinue: () => void;
  onNotNow: () => void;
}) {
  const t = useTranslations('common.aiConsent');
  const { open, saving, failed, updated } = notice;

  return (
    <ChoiceDialog
      open={open}
      busy={saving}
      onDismiss={onNotNow}
      title={t('title')}
      lead={updated ? t('updated') : undefined}
      body={t('body')}
      note={t('shared')}
      error={failed ? t('error') : undefined}
      link={
        <Link
          href="/docs/legal/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="w-fit font-sans-display text-[13px] text-kallo-text underline decoration-kallo-border underline-offset-4 hover:decoration-kallo-text"
        >
          {t('privacyLink')}
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          onClick={onNotNow}
          disabled={saving}
          className={choiceButton}
        >
          {t('notNow')}
        </Button>

        <Button
          onClick={onContinue}
          disabled={saving}
          aria-busy={saving}
          className={choiceButton}
        >
          {saving && <Loader2 className="size-icon-inline animate-spin" />}
          {t('continue')}
        </Button>
      </div>
    </ChoiceDialog>
  );
}
