'use client';

import { Lock, PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  SCAN_BARE,
  SCAN_OUTLINE,
  SCAN_PRIMARY,
  ScanFooter,
} from '../frame/chrome';

export interface ScanStateAction {
  label: string;
  onClick: () => void;
  locked?: boolean;
}

/**
 * The footer of a miss (no match, a failed lookup, an unreadable label). The
 * miss itself is one line under the frozen frame. The ways on sit on the
 * right, the primary filled; with Enter manually on the left as a third,
 * the second is outlined, otherwise it is plain.
 */
export function ScanMissFooter({
  primary,
  secondary,
  enterManually,
}: {
  primary: ScanStateAction;
  secondary?: ScanStateAction;
  enterManually?: Omit<ScanStateAction, 'label'>;
}) {
  const t = useTranslations('logging.scan');
  const secondaryClass = enterManually ? SCAN_OUTLINE : SCAN_BARE;

  return (
    <ScanFooter className="flex-wrap gap-y-2">
      {enterManually && (
        <button
          type="button"
          onClick={enterManually.onClick}
          className={`${SCAN_BARE} -ml-3`}
        >
          {enterManually.locked ? <Lock /> : <PencilLine />}
          {t('enterManually')}
        </button>
      )}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
        {secondary && (
          <button
            type="button"
            onClick={secondary.onClick}
            className={secondaryClass}
          >
            {secondary.locked && <Lock />}
            {secondary.label}
          </button>
        )}
        <button
          type="button"
          onClick={primary.onClick}
          className={SCAN_PRIMARY}
        >
          {primary.locked && <Lock />}
          {primary.label}
        </button>
      </div>
    </ScanFooter>
  );
}
