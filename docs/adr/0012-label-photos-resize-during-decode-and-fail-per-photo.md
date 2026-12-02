# 0012. Label photos are resized during decode, and a failed read names its own photo

Status: Accepted (2026-12-02)
Code: `hooks/meals/entry/use-nutrition-ocr.ts` (`compressNutritionLabelImage`, `OcrScanError`), `components/logging/input/scan/use-label.ts`

## Context

Nutrition label photos come from phone cameras and can be very large. Decoding one at full size creates a full-resolution RGBA bitmap in page memory before any canvas work starts.

The scan dialog can read several photos at once, and the hook's `error` state is shared by all of them.

## Decision

`compressNutritionLabelImage` passes `resizeWidth: OCR_CLIENT_RESIZE_WIDTH` to `createImageBitmap`, so the photo is resized while it is decoded and the full-size bitmap is never made.

A failed read throws `OcrScanError`, which carries its `OcrErrorCode`. A caller that tracks several reads (`components/logging/input/scan/use-label.ts`) uses that code to pin each failure to its own photo instead of reading the shared state.

## Consequences

Decoding at full size and scaling afterwards can exhaust memory on a phone browser with a high-resolution photo. Throwing a plain `Error` leaves a multi-photo caller unable to tell which photo failed or why.
