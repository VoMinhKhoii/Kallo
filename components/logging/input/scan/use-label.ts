'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  OcrScanError,
  useNutritionOcr,
} from '@/hooks/meals/entry/use-nutrition-ocr';
import type {
  OcrErrorCode,
  ParsedNutritionLabel,
} from '@/lib/domain/nutrition/ocr/schema';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';

/**
 * Reading one label photo: it is read the moment it is taken or picked (no
 * second "scan this photo" step), held on the camera stage while it is read
 * and under its result, and dropped on "Not now" to AI processing.
 *
 * The latest photo always wins: a read that lands after a newer photo, a
 * retake or a close is dropped by the token, never shown. Object URLs are
 * revoked whenever a photo is replaced or the dialog goes away.
 */
export function useScanLabel(aiConsent: AiConsentGate) {
  const { scanLabel } = useNutritionOcr(aiConsent);
  const [photo, setPhoto] = useState<string | null>(null);
  const [label, setLabel] = useState<ParsedNutritionLabel | null>(null);
  // Held here, per photo, rather than read from the OCR hook: its pending
  // and error state are shared by every request, so a read the user already
  // left would otherwise spin, fail or rename the current failure.
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<OcrErrorCode | null>(null);
  const errorRef = useRef<OcrErrorCode | null>(null);
  const tokenRef = useRef(0);
  const fileRef = useRef<File | null>(null);
  const photoRef = useRef<string | null>(null);

  const showError = useCallback((next: OcrErrorCode | null) => {
    errorRef.current = next;
    setError(next);
  }, []);

  const showPhoto = useCallback((next: string | null) => {
    if (photoRef.current) URL.revokeObjectURL(photoRef.current);
    photoRef.current = next;
    setPhoto(next);
  }, []);

  useEffect(
    () => () => {
      tokenRef.current += 1;
      if (photoRef.current) URL.revokeObjectURL(photoRef.current);
    },
    []
  );

  const reset = useCallback(() => {
    tokenRef.current += 1;
    fileRef.current = null;
    showPhoto(null);
    setLabel(null);
    setReading(false);
    showError(null);
  }, [showError, showPhoto]);

  const begin = useCallback(
    async (file: File, retrying: boolean) => {
      const token = ++tokenRef.current;
      const previousError = errorRef.current;
      fileRef.current = file;
      showPhoto(URL.createObjectURL(file));
      setLabel(null);
      if (!retrying) showError(null);
      const start = () => {
        if (token !== tokenRef.current) return;
        showError(null);
        setReading(true);
      };
      try {
        const result = await scanLabel(file, start);
        if (token !== tokenRef.current) return;
        setReading(false);
        if (result) setLabel(result);
        else if (retrying) showError(previousError);
        else reset();
      } catch (failure) {
        if (token !== tokenRef.current) return;
        setReading(false);
        showError(
          failure instanceof OcrScanError ? failure.code : 'server_error'
        );
      }
    },
    [reset, scanLabel, showError, showPhoto]
  );

  const read = useCallback((file: File) => begin(file, false), [begin]);

  const retry = useCallback(() => {
    if (fileRef.current) begin(fileRef.current, true);
  }, [begin]);

  return {
    photo,
    label,
    reading,
    /** This photo's failure — never one from a photo the user moved past. */
    error,
    read,
    retry,
    reset,
    /** The photo session now, for a capture that resolves later. */
    session: () => tokenRef.current,
    isCurrent: (session: number) => session === tokenRef.current,
  };
}
