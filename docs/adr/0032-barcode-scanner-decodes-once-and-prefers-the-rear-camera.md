# 0032. The web barcode scanner decodes once, stops before handing off, and prefers the rear camera

Status: Accepted (2026-12-02)
Code: `hooks/ui/use-barcode-camera-scanner.ts` (`useBarcodeCameraScanner`, `grabFrame`, `stopScanner`)

## Context

The web scan dialog reads barcodes with html5-qrcode. The library fires its success callback once per decoded frame and can fire several times before `stop()` actually halts scanning. Two callers, a successful decode and the effect cleanup, can both see `isScanning === true` before either `stop()` resolves. Camera labels name the rear lens in many languages, and on many phones `devices[0]` is the selfie camera.

## Decision

- `hasDecodedRef` lets only the first decode start the scan-to-lookup pipeline. It resets each time the scanner starts a fresh attempt.
- `isStoppingRef` guards `stopScanner` against a concurrent second stop.
- On a decode the hook grabs the current video frame first (`grabFrame`, a JPEG data URL), because stopping the scanner removes the video. Then it stops the scanner, and only then calls `onDecode(decodedText, frame)`. The caller may start network work right away and can show the held picture while the code is looked up.
- Camera choice: the user's explicit pick, then a camera whose label matches `/back|rear|environment|traseira|rück|arrière|sau/i`, then `{ facingMode: 'environment' }` when no label matches. The hook never assumes `devices[0]` is the rear lens. `facingMode` is a plain string: html5-qrcode rejects `{ ideal: 'environment' }` ("'facingMode' should be string or object with exact as key"), and a bare string is already a preference, not a requirement.
- The decodable box is 90% of the width and 70% of the height of the view (at least 50px each way) for reliable hits.

## Consequences

Without the single-flight guard one scan triggers several lookups. Grabbing the frame after `stop()` returns null. Falling back to `devices[0]` opens the selfie camera on many phones. Wrapping `facingMode` in `{ ideal: … }` stops the camera from starting wherever no camera is labelled as the rear one, which is every laptop (fixed in #663).
