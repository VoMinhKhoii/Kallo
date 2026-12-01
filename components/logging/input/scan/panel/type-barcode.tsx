'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SCAN_BARE, SCAN_PRIMARY, ScanFooter } from '../frame/chrome';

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
  onCancel,
  onLookUp,
}: {
  onCancel: () => void;
  onLookUp: (digits: string) => void;
}) {
  const t = useTranslations('logging.scan');
  const [value, setValue] = useState('');
  const digits = value.replace(/\D/g, '');
  const ready = digits.length >= MIN_BARCODE_DIGITS;

  return (
    <ScanFooter>
      <form
        className="flex w-full items-center gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onLookUp(digits);
        }}
      >
        <input
          // biome-ignore lint/a11y/noAutofocus: typing is why this field opened.
          autoFocus
          aria-label={t('typeBarcode')}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          placeholder={t('digitsPlaceholder')}
          onChange={(event) => setValue(groupBarcodeDigits(event.target.value))}
          onKeyDown={(event) => {
            // Escape leaves the field, not the whole dialog.
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              onCancel();
            }
          }}
          className="mr-1 h-11 min-w-0 flex-1 rounded-xl border border-kallo-border bg-card px-3 font-mono text-base text-kallo-text tabular-nums outline-none transition-colors placeholder:text-kallo-text-muted/60 hover:border-kallo-accent/50 focus:border-kallo-accent"
        />
        <button type="button" onClick={onCancel} className={SCAN_BARE}>
          {t('cancel')}
        </button>
        <button type="submit" disabled={!ready} className={SCAN_PRIMARY}>
          {t('lookUp')}
        </button>
      </form>
    </ScanFooter>
  );
}
