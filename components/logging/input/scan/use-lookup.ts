'use client';

import { useCallback, useRef, useState } from 'react';
import { searchBarcodeAction } from '@/lib/actions/logging/barcode';
import { tryDecodeFontEncodedBarcode } from '@/lib/domain/barcode/decode';
import type {
  BarcodeErrorCode,
  ParsedBarcodeProduct,
} from '@/lib/domain/barcode/types';

export type ScanLookupSource = 'camera' | 'typed';

/** A lookup: the code (digits only), camera or typed, and the camera frame it
 *  was read in — held under the result — once there is one. */
export type ScanLookup =
  | { phase: 'idle'; frame: null }
  | {
      phase: 'searching';
      code: string;
      source: ScanLookupSource;
      frame: string | null;
    }
  | {
      phase: 'found';
      code: string;
      source: ScanLookupSource;
      product: ParsedBarcodeProduct;
      frame: string | null;
    }
  | {
      phase: 'miss';
      code: string;
      source: ScanLookupSource;
      error: BarcodeErrorCode;
      frame: string | null;
    };

const IDLE: ScanLookup = { phase: 'idle', frame: null };

/**
 * Looking a barcode up. A lookup that lands after the user moved on (closed,
 * switched mode, went back to scanning) is dropped by the generation counter
 * rather than raising a result they already left.
 */
export function useScanLookup() {
  const [lookup, setLookup] = useState<ScanLookup>(IDLE);
  const generationRef = useRef(0);

  const search = useCallback(
    async (
      raw: string,
      source: ScanLookupSource,
      frame: string | null = null
    ) => {
      const generation = ++generationRef.current;
      const code = tryDecodeFontEncodedBarcode(raw);
      setLookup({ phase: 'searching', code, source, frame });
      let next: ScanLookup;
      try {
        const res = await searchBarcodeAction({ barcode: code });
        next = res.success
          ? { phase: 'found', code, source, product: res.data, frame }
          : { phase: 'miss', code, source, error: res.code, frame };
      } catch {
        next = { phase: 'miss', code, source, error: 'server_error', frame };
      }
      if (generation === generationRef.current) setLookup(next);
    },
    []
  );

  const reset = useCallback(() => {
    generationRef.current += 1;
    setLookup(IDLE);
  }, []);

  const retry = () => {
    if (lookup.phase === 'miss')
      search(lookup.code, lookup.source, lookup.frame);
  };

  return { lookup, search, retry, reset };
}
