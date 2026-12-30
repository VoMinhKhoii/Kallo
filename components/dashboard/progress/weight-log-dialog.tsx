'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CompactWeightLog } from '@/components/dashboard/current/compact-weight-log';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/core/ui/cn';

interface WeightLogDialogProps {
  currentWeight: number;
  todayWeight: number | null | undefined;
  todayDate: string;
  compact?: boolean;
}

/**
 * The Progress card's log affordance. It follows the established web dialog
 * anatomy used by Share Meal: editorial title, top-right close, focused body,
 * and a separated action footer. On phones it is a bottom sheet, like
 * Flutter's.
 */
export function WeightLogDialog({
  currentWeight,
  todayWeight,
  todayDate,
  compact,
}: WeightLogDialogProps) {
  const t = useTranslations('dashboard');
  const [open, setOpen] = useState(false);
  const label =
    typeof todayWeight === 'number'
      ? t('weightCard.update')
      : t('weightCard.logWeight');

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={setOpen}
      title={t('weightCard.logWeight')}
      trigger={
        <Button
          size="xs"
          title={label}
          className="h-9 min-w-9 shrink-0 gap-1.5 rounded-xl bg-kallo-btn @[370px]:has-[>svg]:px-3 text-kallo-btn-ink hover:bg-kallo-btn-hover"
        >
          <Plus aria-hidden className="size-icon-inline" />
          <span
            className={cn(
              'sr-only',
              compact ? '@[370px]:not-sr-only' : '@[246px]:not-sr-only'
            )}
          >
            {label}
          </span>
        </Button>
      }
      dialogClassName="sm:max-w-md"
    >
      <CompactWeightLog
        currentWeight={currentWeight}
        todayWeight={todayWeight}
        todayDate={todayDate}
        autoFocus
        onCancel={() => setOpen(false)}
        onSaved={() => setOpen(false)}
      />
    </ResponsiveModal>
  );
}
