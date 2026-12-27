'use client';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { cn } from '@/lib/core/ui/cn';
import { SCAN_FIELD } from '../editor/field';
import { SCAN_BARE, SCAN_PRIMARY, ScanFooter } from '../frame/chrome';
import { useScanOnPhone } from '../frame/shell';
import { ScanNoticeLine } from './notice';

/** The digits of the longest retail code (GTIN-14); EAN-8 is the shortest. */
export const MAX_BARCODE_DIGITS = 14;
export const MIN_BARCODE_DIGITS = 8;

/** Digits only, at most 14, grouped in fours so a long code reads against the
 *  pack at a glance ("8938 5078 4913 1"). */
export function groupBarcodeDigits(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, MAX_BARCODE_DIGITS);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/**
 * "Type barcode": the camera's footer becomes the field — Log weight's 44px
 * field, the digits in mono — with Cancel and one Look up that waits for a
 * whole code. The camera keeps reading meanwhile: a code it catches wins.
 */
export function TypeBarcodeFooter({
  value,
  pending,
  error,
  onValue,
  onCancel,
  onLookUp,
}: {
  value: string;
  pending: boolean;
  error: string | null;
  onValue: (value: string) => void;
  onCancel: () => void;
  onLookUp: (digits: string) => void;
}) {
  const t = useTranslations('logging.scan');
  const phone = useScanOnPhone();
  const errorId = useId();
  const digits = value.replace(/\D/g, '');
  const ready = digits.length >= MIN_BARCODE_DIGITS;

  const field = (
    <input
      // eslint-disable-next-line jsx-a11y/no-autofocus -- typing is why this field opened.
      autoFocus
      aria-label={t('typeBarcode')}
      aria-invalid={error !== null}
      aria-describedby={error ? errorId : undefined}
      inputMode="numeric"
      autoComplete="off"
      readOnly={pending}
      value={value}
      placeholder={t('digitsPlaceholder')}
      onChange={(event) => onValue(groupBarcodeDigits(event.target.value))}
      className={cn(
        SCAN_FIELD,
        'font-mono tabular-nums placeholder:text-kallo-text-muted/60',
        !phone && 'mr-1 w-auto min-w-0 flex-1'
      )}
    />
  );
  const actions = (
    <>
      <button type="button" onClick={onCancel} className={SCAN_BARE}>
        {t('cancel')}
      </button>
      <button
        type="submit"
        disabled={!ready}
        aria-disabled={pending}
        className={SCAN_PRIMARY}
      >
        {pending && <Loader2 className="animate-spin" />}
        {t('lookUp')}
      </button>
    </>
  );
  const notice = error && (
    <ScanNoticeLine id={errorId} text={error} tone="error" />
  );

  return (
    <ScanFooter>
      <form
        className="flex w-full flex-col gap-2"
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !pending) onLookUp(digits);
        }}
      >
        {phone ? (
          <>
            {field}
            {notice}
            <div className="flex items-center justify-end gap-1">{actions}</div>
          </>
        ) : (
          <>
            <div className="flex w-full items-center gap-1">
              {field}
              {actions}
            </div>
            {notice}
          </>
        )}
      </form>
    </ScanFooter>
  );
}
