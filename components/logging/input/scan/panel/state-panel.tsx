'use client';

import { PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/core/ui/cn';
import { SCAN_BARE, SCAN_PRIMARY, ScanFooter } from '../frame/chrome';
import { useScanOnPhone } from '../frame/shell';

export interface ScanStateAction {
  label: string;
  onClick: () => void;
}

/**
 * The footer of a miss (no match, a failed lookup, an unreadable label). The
 * miss itself is the header — its title, the reason under it — over the
 * frozen frame. Enter manually stays on the left, where it is under the live
 * camera; the ways on are on the right, the first one filled.
 */
export function ScanMissFooter({
  actions,
  onEnterManually,
}: {
  actions: ScanStateAction[];
  onEnterManually: () => void;
}) {
  const t = useTranslations('logging.scan');
  const phone = useScanOnPhone();
  const [first, ...rest] = actions;
  return (
    <ScanFooter>
      <button
        type="button"
        onClick={onEnterManually}
        className={`${SCAN_BARE} -ml-3`}
      >
        <PencilLine />
        <span className={cn(phone && 'sr-only')}>{t('enterManually')}</span>
      </button>
      <div className="ml-auto flex items-center gap-1">
        {rest.map(({ label, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className={SCAN_BARE}
          >
            {label}
          </button>
        ))}
        {first && (
          <button
            type="button"
            onClick={first.onClick}
            className={SCAN_PRIMARY}
          >
            {first.label}
          </button>
        )}
      </div>
    </ScanFooter>
  );
}
