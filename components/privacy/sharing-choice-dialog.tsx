'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ChoiceDialog, choiceButton } from '@/components/privacy/choice-dialog';
import { Button } from '@/components/ui/button';

export function SharingChoiceDialog({
  open,
  saving,
  failed,
  onChoose,
  onCancel,
}: {
  open: boolean;
  saving: boolean | null;
  failed: boolean;
  onChoose: (enabled: boolean) => void;
  onCancel: (error: Error) => void;
}) {
  const t = useTranslations('common.sharingChoice');
  const common = useTranslations('common');
  const busy = saving !== null;
  const cancel = () => onCancel(new Error(t('error')));

  return (
    <ChoiceDialog
      open={open}
      busy={busy}
      onDismiss={() => (failed ? cancel() : onChoose(false))}
      title={t('title')}
      body={t('body')}
      note={t('settingsHint')}
    >
      {failed && (
        <p
          role="alert"
          className="font-sans-display text-[13px] text-kallo-danger"
        >
          {t('error')}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Button
          onClick={() => onChoose(true)}
          disabled={busy}
          aria-busy={saving === true}
          className={choiceButton}
        >
          {saving === true && (
            <Loader2 className="size-icon-inline animate-spin" />
          )}
          {t('enable')}
        </Button>
        <Button
          variant="secondary"
          onClick={() => onChoose(false)}
          disabled={busy}
          aria-busy={saving === false}
          className={choiceButton}
        >
          {saving === false && (
            <Loader2 className="size-icon-inline animate-spin" />
          )}
          {t('keepPrivate')}
        </Button>
        {failed && (
          <Button variant="ghost" disabled={busy} onClick={cancel}>
            {common('cancel')}
          </Button>
        )}
      </div>
    </ChoiceDialog>
  );
}
