'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/core/ui/cn';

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
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next || busy) return;
        if (failed) cancel();
        else onChoose(false);
      }}
    >
      <AlertDialogContent
        className={cn(
          dialogShell.card,
          'max-h-[90dvh] gap-5 overflow-y-auto p-[22px] sm:max-w-md'
        )}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <div className="grid gap-2 text-left">
          <AlertDialogTitle className={cn(dialogShell.title, 'break-words')}>
            {t('title')}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 font-sans-display text-[14px] text-kallo-text leading-relaxed">
              <p>{t('body')}</p>
              <p className="text-kallo-text-muted">{t('settingsHint')}</p>
            </div>
          </AlertDialogDescription>
        </div>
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
            className="h-auto min-h-11 whitespace-normal rounded-xl font-sans-display"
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
            className="h-auto min-h-11 whitespace-normal rounded-xl font-sans-display"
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
