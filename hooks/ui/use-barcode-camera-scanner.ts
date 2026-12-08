'use client';

import type { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraStatus =
  | 'initializing'
  | 'scanning'
  | 'permission-denied'
  | 'error';

export interface CameraDevice {
  id: string;
  label: string;
}

interface UseBarcodeCameraScannerOptions {
  isActive: boolean;
  onDecode: (decodedText: string, frame: string | null) => void;
}

export const BARCODE_SCANNER_ELEMENT_ID = 'kallo-barcode-scanner';

const RESIZE_SETTLE_MS = 200;
const SCANNING_STATE = 2 satisfies Html5QrcodeScannerState.SCANNING;

async function stopIfRunning(scanner: Html5Qrcode) {
  if (scanner.getState() === SCANNING_STATE) await scanner.stop();
}

function useSettledWidth(element: HTMLElement | null): number | null {
  const [width, setWidth] = useState<number | null>(null);
  useEffect(() => {
    if (!element) return setWidth(null);
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => setWidth(element.clientWidth), RESIZE_SETTLE_MS);
    });
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [element]);
  return width;
}

function grabFrame(): string | null {
  const video = document.querySelector<HTMLVideoElement>(
    `#${BARCODE_SCANNER_ELEMENT_ID} video`
  );
  if (!video?.videoWidth) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return null;
  }
}

function playBeep() {
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return;
    const ctx = new AudioContextCtor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    osc.start();
    setTimeout(() => {
      try {
        osc.stop();
        ctx.close();
      } catch {}
    }, 120);
  } catch (e) {
    console.warn('Audio beep failed', e);
  }
}

function vibrate() {
  if (navigator.vibrate) {
    try {
      navigator.vibrate(80);
    } catch {}
  }
}

export function useBarcodeCameraScanner({
  isActive,
  onDecode,
}: UseBarcodeCameraScannerOptions) {
  const [cameraStatus, setCameraStatus] =
    useState<CameraStatus>('initializing');
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [effectiveCameraId, setEffectiveCameraId] = useState<string | null>(
    null
  );
  const [region, setRegion] = useState<HTMLElement | null>(null);
  const regionWidth = useSettledWidth(region);
  const qrCodeScannerRef = useRef<Html5Qrcode | null>(null);
  const isStoppingRef = useRef(false);
  const hasDecodedRef = useRef(false);

  const stopScanner = useCallback(async () => {
    if (!qrCodeScannerRef.current || isStoppingRef.current) return;
    isStoppingRef.current = true;
    try {
      await stopIfRunning(qrCodeScannerRef.current);
    } catch (err) {
      console.error('Error stopping scanner:', err);
    } finally {
      qrCodeScannerRef.current = null;
      isStoppingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isActive || !region || !regionWidth) return;

    let isMounted = true;
    hasDecodedRef.current = false;
    let scannerInstance: Html5Qrcode | null = null;

    const startScanner = async () => {
      try {
        setCameraStatus('initializing');
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import(
          'html5-qrcode'
        );
        if (!isMounted) return;

        let devices: CameraDevice[] = [];
        try {
          devices = await Html5Qrcode.getCameras();
          if (isMounted) {
            setCameras(devices);
          }
        } catch (e) {
          console.warn('Failed to get cameras:', e);
        }

        await new Promise((resolve) => setTimeout(resolve, 150));
        if (!isMounted) return;

        const scanner = new Html5Qrcode(region.id, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
          ],
          verbose: false,
        });
        qrCodeScannerRef.current = scanner;
        scannerInstance = scanner;

        const environmentCamera = devices.find((device) =>
          /back|rear|environment|traseira|rück|arrière|sau/i.test(device.label)
        );
        const cameraConfig =
          selectedCameraId ||
          environmentCamera?.id ||
          ({ facingMode: 'environment' } as const);

        await scanner.start(
          cameraConfig,
          {
            fps: 25,
            qrbox: (width: number, height: number) => {
              const w = Math.min(width, Math.max(50, Math.round(width * 0.9)));
              const h = Math.min(
                height,
                Math.max(50, Math.round(height * 0.7))
              );
              return { width: w, height: h };
            },
            aspectRatio: 1.333333,
          },
          (decodedText: string) => {
            if (!isMounted || hasDecodedRef.current) return;
            hasDecodedRef.current = true;

            playBeep();
            vibrate();
            const frame = grabFrame();

            stopScanner().then(() => {
              if (!isMounted) return;
              onDecode(decodedText, frame);
            });
          },
          () => {}
        );

        if (!isMounted) {
          await stopIfRunning(scanner);
          if (qrCodeScannerRef.current === scanner) {
            qrCodeScannerRef.current = null;
          }
          return;
        }
        const runningCameraId = scanner.getRunningTrackSettings().deviceId;
        setEffectiveCameraId(
          runningCameraId ??
            (typeof cameraConfig === 'string' ? cameraConfig : null)
        );
        setCameraStatus('scanning');
      } catch (err) {
        console.error('Failed to start scanner:', err);
        if (isMounted) {
          const errStr = String(err).toLowerCase();
          if (errStr.includes('permission') || errStr.includes('notallowed')) {
            setCameraStatus('permission-denied');
          } else {
            setCameraStatus('error');
          }
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (scannerInstance) stopIfRunning(scannerInstance).catch(console.error);
    };
  }, [isActive, onDecode, region, regionWidth, selectedCameraId, stopScanner]);

  return {
    regionRef: setRegion,
    cameraStatus,
    cameras,
    selectedCameraId,
    effectiveCameraId,
    setSelectedCameraId,
    stopScanner,
  };
}
