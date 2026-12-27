// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const scanner = vi.hoisted(() => ({
  state: 1,
  start: vi.fn(),
  stop: vi.fn(),
  getCameras: vi.fn(),
  getRunningTrackSettings: vi.fn(),
}));

vi.mock('html5-qrcode', () => {
  class Html5Qrcode {
    static getCameras = scanner.getCameras;
    start = scanner.start;
    stop = scanner.stop;
    getState = () => scanner.state;
    getRunningTrackSettings = scanner.getRunningTrackSettings;
  }
  return {
    Html5Qrcode,
    Html5QrcodeSupportedFormats: {
      EAN_13: 1,
      EAN_8: 2,
      UPC_A: 3,
      UPC_E: 4,
      CODE_128: 5,
    },
  };
});

import {
  BARCODE_SCANNER_ELEMENT_ID,
  useBarcodeCameraScanner,
} from '../use-barcode-camera-scanner';

function region(width = 400) {
  const element = document.createElement('div');
  element.id = BARCODE_SCANNER_ELEMENT_ID;
  Object.defineProperty(element, 'clientWidth', {
    configurable: true,
    value: width,
  });
  return element;
}

function renderScanner(box = region(), onDecode = vi.fn()) {
  const hook = renderHook(() =>
    useBarcodeCameraScanner({ isActive: true, onDecode })
  );
  act(() => hook.result.current.regionRef(box));
  return hook;
}

beforeEach(() => {
  vi.clearAllMocks();
  scanner.state = 1;
  scanner.stop.mockResolvedValue(undefined);
  scanner.getRunningTrackSettings.mockReturnValue({
    deviceId: 'rear-camera',
  });
  scanner.getCameras.mockResolvedValue([
    { id: 'front-camera', label: 'Front Camera' },
    { id: 'rear-camera', label: 'Back Camera' },
  ]);
});

describe('useBarcodeCameraScanner', () => {
  it('prefers a labeled rear camera over devices[0]', async () => {
    scanner.start.mockResolvedValue(undefined);
    const { result, unmount } = renderScanner();

    await waitFor(() => expect(scanner.start).toHaveBeenCalledOnce());
    expect(scanner.start.mock.calls[0][0]).toBe('rear-camera');
    await waitFor(() =>
      expect(result.current.effectiveCameraId).toBe('rear-camera')
    );
    unmount();
  });

  it('stops a scanner whose pending start resolves after unmount', async () => {
    let resolveStart: (() => void) | undefined;
    scanner.start.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        })
    );
    const { unmount } = renderScanner();
    await waitFor(() => expect(scanner.start).toHaveBeenCalledOnce());

    unmount();
    scanner.state = 2;
    await act(async () => resolveStart?.());
    await waitFor(() => expect(scanner.stop).toHaveBeenCalledOnce());
  });

  it('starts on the 4:3 crop the scan stage shows and clamps qrbox inside the stream', async () => {
    scanner.start.mockResolvedValue(undefined);
    const { unmount } = renderScanner();

    await waitFor(() => expect(scanner.start).toHaveBeenCalledOnce());
    const config = scanner.start.mock.calls[0][1] as {
      aspectRatio?: number;
      qrbox: (
        width: number,
        height: number
      ) => { width: number; height: number };
    };
    expect(config.aspectRatio).toBeCloseTo(4 / 3, 3);

    for (const [w, h] of [
      [720, 1280],
      [1920, 1080],
      [600, 600],
      [60, 60],
      [40, 40],
    ] as const) {
      const box = config.qrbox(w, h);
      expect(box.width).toBeGreaterThanOrEqual(Math.min(w, 50));
      expect(box.width).toBeLessThanOrEqual(w);
      expect(box.height).toBeGreaterThanOrEqual(Math.min(h, 50));
      expect(box.height).toBeLessThanOrEqual(h);
    }
    unmount();
  });

  it('moves to the new box when the old one is replaced', async () => {
    scanner.start.mockImplementation(async () => {
      scanner.state = 2;
    });
    const { result, unmount } = renderScanner();
    await waitFor(() => expect(result.current.cameraStatus).toBe('scanning'));

    act(() => {
      result.current.regionRef(null);
      result.current.regionRef(region());
    });

    await waitFor(() => expect(scanner.start).toHaveBeenCalledTimes(2));
    expect(scanner.stop).toHaveBeenCalledOnce();
    unmount();
  });

  it('still reads after the replaced camera delivers a late code', async () => {
    scanner.start.mockImplementation(async () => {
      scanner.state = 2;
    });
    const onDecode = vi.fn();
    const { result, unmount } = renderScanner(region(), onDecode);
    await waitFor(() => expect(scanner.start).toHaveBeenCalledOnce());
    act(() => {
      result.current.regionRef(null);
      result.current.regionRef(region());
    });
    await waitFor(() => expect(scanner.start).toHaveBeenCalledTimes(2));
    const [late, current] = scanner.start.mock.calls.map((call) => call[2]);

    await act(async () => late('8938507849131'));
    expect(onDecode).not.toHaveBeenCalled();
    await act(async () => current('8938507849131'));

    await waitFor(() => expect(onDecode).toHaveBeenCalledOnce());
    unmount();
  });

  it('starts again at the new size when its box is resized in place', async () => {
    let resized = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      }
    );
    scanner.start.mockImplementation(async () => {
      scanner.state = 2;
    });
    const box = region(128);
    const { result, unmount } = renderScanner(box);
    await waitFor(() => expect(result.current.cameraStatus).toBe('scanning'));

    Object.defineProperty(box, 'clientWidth', { value: 400 });
    act(() => resized());

    await waitFor(() => expect(scanner.start).toHaveBeenCalledTimes(2));
    expect(scanner.stop).toHaveBeenCalledOnce();
    unmount();
    vi.unstubAllGlobals();
  });
});
