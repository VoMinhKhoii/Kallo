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
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/core/ui/cn';

/**
 * The ask, once per consent text, before Kallo sends anything to the AI
 * (App Store 5.1.2(i)): who receives what, what they never get, and where to
 * read more. "Continue" records consent; "Not now" sends nothing.
 *
 * Controlled and presentational — `AiConsentProvider` owns when it opens and
 * what the answer does.
 */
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
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onNotNow();
      }}
    >
      <AlertDialogContent
        className={cn(
          dialogShell.card,
          'max-h-[90dvh] gap-5 overflow-y-auto p-[22px] sm:max-w-md'
        )}
        onEscapeKeyDown={(event) => {
          if (isSaving) event.preventDefault();
        }}
      >
        <div className="grid gap-2 text-left">
          <AlertDialogTitle className={cn(dialogShell.title, 'break-words')}>
            {t('title')}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2 font-sans-display text-[14px] text-kallo-text leading-relaxed">
              <p>{t('body')}</p>
              <p className="text-kallo-text-muted">{t('shared')}</p>
            </div>
          </AlertDialogDescription>
          <Link
            href="/docs/legal/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit font-sans-display text-[13px] text-kallo-text underline decoration-kallo-border underline-offset-4 hover:decoration-kallo-text"
          >
            {t('privacyLink')}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            onClick={onNotNow}
            disabled={isSaving}
            className="h-auto min-h-11 whitespace-normal rounded-xl font-sans-display"
          >
            {t('notNow')}
          </Button>
          {/* A plain button, not AlertDialogAction: the action closes the
              dialog on click, and it must stay open until the write lands. */}
          <Button
            onClick={onContinue}
            disabled={isSaving}
            aria-busy={isSaving}
            className="h-auto min-h-11 whitespace-normal rounded-xl font-sans-display"
          >
            {isSaving && <Loader2 className="size-icon-inline animate-spin" />}
            {t('continue')}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
