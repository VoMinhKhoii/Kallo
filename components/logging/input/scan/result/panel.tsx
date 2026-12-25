'use client';

import { Loader2, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';
import type { LabelOrigin } from '@/lib/domain/nutrition/ocr/schema';
import {
  initialScanAmount,
  resolveScanAmount,
  type ScanAmount,
} from '@/lib/domain/scan/amount';
import type { ScanFood } from '@/lib/domain/scan/food';
import {
  SCAN_BARE,
  SCAN_OUTLINE,
  SCAN_PRIMARY,
  ScanBody,
  ScanFooter,
  ScanHeader,
} from '../frame/chrome';
import { useScanOnPhone } from '../frame/shell';
import { ScanNoticeLine } from '../panel/notice';
import { ScanResultBody } from './body';

const LABEL_SUBTITLE: Record<LabelOrigin, string> = {
  label: 'scan.fromLabel',
  menu: 'scan.fromMenu',
  estimate: 'scan.estimated',
};

/**
 * A scan result, laid out like Edit meal: the food as the title, its brand
 * (or "From the label") under it, the summary and the amount box, then Scan
 * again on the left and Edit · Add meal on the right. The amount is the
 * dialog's, so it survives an edit.
 */
export function ScanResultPanel({
  food,
  amount: chosen,
  saving,
  errorKey,
  onAmount,
  onClose,
  onScanAgain,
  onEdit,
  onAdd,
}: {
  food: ScanFood;
  amount: ScanAmount | null;
  saving: boolean;
  /** A `logging` message key, when the last save failed. */
  errorKey: string | null;
  onAmount: (amount: ScanAmount) => void;
  /** Closes the dialog. */
  onClose: () => void;
  /** Back to a live camera. */
  onScanAgain: () => void;
  onEdit: () => void;
  onAdd: (amount: number) => void;
}) {
  const t = useTranslations('logging');
  const phone = useScanOnPhone();
  const amount = chosen ?? initialScanAmount(food);
  const resolved = resolveScanAmount(amount, food);
  const subtitle =
    food.source === 'label'
      ? t(LABEL_SUBTITLE[food.origin ?? 'label'])
      : food.brand;

  return (
    <>
      <ScanHeader
        title={food.name}
        subtitle={subtitle}
        closeLabel={t('scan.close')}
        closeDisabled={saving}
        onClose={onClose}
      />
      <ScanBody>
        <ScanResultBody
          food={food}
          amount={amount}
          disabled={saving}
          onAmount={onAmount}
        />
      </ScanBody>
      {errorKey && (
        <ScanNoticeLine
          text={t(errorKey)}
          tone="error"
          className={cn('shrink-0 pt-3', phone ? 'px-4' : 'px-[22px]')}
        />
      )}
      <ScanFooter>
        <button
          type="button"
          disabled={saving}
          onClick={onScanAgain}
          className={`${SCAN_BARE} -ml-3`}
        >
          <RotateCcw />
          {t('scan.scanAgain')}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onEdit}
          className={`${SCAN_OUTLINE} ml-auto`}
        >
          {t('scan.edit')}
        </button>
        <button
          type="button"
          disabled={saving}
          aria-busy={saving}
          onClick={() => onAdd(resolved)}
          className={SCAN_PRIMARY}
        >
          {saving && <Loader2 className="animate-spin" />}
          {t('scan.addMeal')}
        </button>
      </ScanFooter>
    </>
  );
}
