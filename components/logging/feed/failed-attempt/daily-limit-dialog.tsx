'use client';

import { useTranslations } from 'next-intl';
import { useTouchSheet } from '@/components/logging/input/composer/use-touch-sheet';
import { ConfirmDialog } from '@/components/shared/confirm-dialog/confirm-dialog';
import type { DailyLimitNotice } from '@/hooks/meals/analysis/use-daily-limit-notice';

export function DailyLimitDialog({
  open,
  onOpenChange,
  onEnterManually,
  focusComposer,
}: DailyLimitNotice) {
  const t = useTranslations('logging');
  const touchSheet = useTouchSheet();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('failedAttempt.dailyLimit.title')}
      description={t('failedAttempt.dailyLimit.body')}
      confirmLabel={t('failedAttempt.dailyLimit.enterManually')}
      cancelLabel={t('failedAttempt.dailyLimit.keepNote')}
      onConfirm={onEnterManually}
      onCloseAutoFocus={
        touchSheet
          ? undefined
          : (event) => {
              event.preventDefault();
              focusComposer();
            }
      }
    />
  );
}
