'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ChoiceDialog, choiceButton } from '@/components/privacy/choice-dialog';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export function AiConsentDialog({
  open,
  isSaving,
  onContinue,
  onNotNow,
}: {
  open: boolean;
  isSaving: boolean;
  onContinue: () => void;
  onNotNow: () => void;
}) {
  const t = useTranslations('common.aiConsent');

  return (
    <ChoiceDialog
      open={open}
      busy={isSaving}
      onDismiss={onNotNow}
      title={t('title')}
      body={t('body')}
      note={t('shared')}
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
          disabled={isSaving}
          className={choiceButton}
        >
          {t('notNow')}
        </Button>

        <Button
          onClick={onContinue}
          disabled={isSaving}
          aria-busy={isSaving}
          className={choiceButton}
        >
          {isSaving && <Loader2 className="size-icon-inline animate-spin" />}
          {t('continue')}
        </Button>
      </div>
    </ChoiceDialog>
  );
}
