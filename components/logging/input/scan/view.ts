import type { BarcodeErrorCode } from '@/lib/domain/barcode/types';
import type {
  OcrErrorCode,
  ParsedNutritionLabel,
} from '@/lib/domain/nutrition/ocr/schema';
import type { ScanDraft } from '@/lib/domain/scan/editor';
import {
  type ScanFood,
  scanFoodFromBarcode,
  scanFoodFromLabel,
} from '@/lib/domain/scan/food';
import type { ScanLookup } from './use-lookup';

export type ScanMode = 'barcode' | 'label';

/**
 * The dialog's current view — the web twin of the Flutter app's
 * `buildScanPanel`, as data so the dialog can also tell whether the camera
 * should be live and whether to widen. `camera` is the live camera with its
 * tools; `busy` the darkened frame while a code is looked up or a photo is
 * read.
 */
export type ScanView =
  | { kind: 'camera' }
  | { kind: 'busy'; text: 'lookingUp' | 'reading' }
  | { kind: 'editor'; food: ScanFood; isNew: boolean; draft: ScanDraft }
  | { kind: 'result'; food: ScanFood; key: string }
  | { kind: 'typing'; pending: boolean; error: BarcodeErrorCode | null }
  | { kind: 'notFound'; code: string }
  | {
      kind: 'lookupFailed';
      code: string;
      error: BarcodeErrorCode;
      retryable: boolean;
    }
  | { kind: 'labelFailed'; error: OcrErrorCode; temporary: boolean };

export type ScanCameraProblem = 'denied' | 'error';

export interface ScanNotice {
  key: string;
  values?: Record<string, string>;
  tone: 'error' | 'neutral';
}

const TEMPORARY_ERRORS: ReadonlySet<string> = new Set([
  'rate_limited',
  'server_error',
]);

export function scanViewFor({
  mode,
  lookup,
  label,
  typing,
  editing,
  editedFood,
  fallbackName,
}: {
  mode: ScanMode;
  lookup: ScanLookup;
  label: {
    reading: boolean;
    label: ParsedNutritionLabel | null;
    error: OcrErrorCode | null;
    photo: string | null;
  };
  typing: boolean;
  editing: { food: ScanFood; isNew: boolean; draft: ScanDraft } | null;
  editedFood: ScanFood | null;
  fallbackName: string;
}): ScanView {
  if (editing) return { kind: 'editor', ...editing };
  if (editedFood) return { kind: 'result', food: editedFood, key: 'edited' };

  if (mode === 'barcode') {
    switch (lookup.phase) {
      case 'searching':
        return lookup.source === 'typed'
          ? { kind: 'typing', pending: true, error: null }
          : { kind: 'busy', text: 'lookingUp' };
      case 'found':
        return {
          kind: 'result',
          food: scanFoodFromBarcode(lookup.product),
          key: `barcode-${lookup.code}`,
        };
      case 'miss':
        if (lookup.error === 'not_found') {
          return { kind: 'notFound', code: lookup.code };
        }
        return lookup.source === 'typed'
          ? { kind: 'typing', pending: false, error: lookup.error }
          : {
              kind: 'lookupFailed',
              code: lookup.code,
              error: lookup.error,
              retryable: TEMPORARY_ERRORS.has(lookup.error),
            };
      default:
        return typing
          ? { kind: 'typing', pending: false, error: null }
          : { kind: 'camera' };
    }
  }

  if (label.reading) return { kind: 'busy', text: 'reading' };
  if (label.label) {
    return {
      kind: 'result',
      food: scanFoodFromLabel(label.label, fallbackName),
      key: 'label',
    };
  }
  // The paywall is the dialog's to open, not a failure.
  if (label.error && label.error !== 'feature_locked') {
    return {
      kind: 'labelFailed',
      error: label.error,
      // A busy or failed SERVICE can read the same photo next time; a photo
      // with no readable table cannot, so it is never offered again.
      temporary:
        label.photo !== null &&
        (TEMPORARY_ERRORS.has(label.error) ||
          label.error === 'ai_consent_required'),
    };
  }
  return { kind: 'camera' };
}

export function scanNoticeFor(view: ScanView): ScanNotice | null {
  switch (view.kind) {
    case 'typing':
      if (!view.error) return null;
      return {
        key:
          view.error === 'server_error'
            ? 'scan.lookupFailedTyped'
            : `barcodeError.${view.error}`,
        tone: 'error',
      };
    case 'notFound':
      return {
        key: 'scan.noMatch',
        values: { code: view.code },
        tone: 'neutral',
      };
    case 'lookupFailed':
      return {
        key:
          view.error === 'server_error'
            ? 'scan.lookupFailedCode'
            : `barcodeError.${view.error}`,
        values: { code: view.code },
        tone: 'error',
      };
    case 'labelFailed':
      if (view.error === 'no_label_detected') {
        return { key: 'scan.noTable', tone: 'neutral' };
      }
      if (view.error === 'ai_consent_required') {
        return { key: 'scan.consentRefused', tone: 'error' };
      }
      return {
        key:
          view.temporary && view.error === 'server_error'
            ? 'scan.labelServiceFailed'
            : `ocrError.${view.error}`,
        tone: 'error',
      };
    default:
      return null;
  }
}

export function cameraProblemKey(
  mode: ScanMode,
  problem: ScanCameraProblem
): string {
  if (mode === 'label') {
    return problem === 'denied'
      ? 'scan.cameraDeniedLabel'
      : 'scan.cameraErrorLabel';
  }
  return problem === 'denied' ? 'scan.cameraDenied' : 'scan.cameraError';
}
