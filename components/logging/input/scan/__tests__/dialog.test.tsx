// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real ICU renderer: the flows read the copy the user reads.
vi.unmock('next-intl');

const h = vi.hoisted(() => ({
  phone: false,
  locked: false,
  openPaywall: vi.fn(),
  onDecode: null as null | ((code: string, frame: string | null) => void),
  decoders: new Set<unknown>(),
  scanLabel: vi.fn(),
  declineConsent: false,
  capturePhoto: vi.fn(),
  cameraStatus: 'scanning' as string,
  labelCameraError: null as null | string,
  torchSupported: false,
  ensureChoice: vi.fn(async () => {}),
}));

vi.mock('@/hooks/social/sharing/use-sharing-choice', () => ({
  useSharingChoice: () => ({ ensure: h.ensureChoice }),
}));

vi.mock('@/hooks/ui/use-mobile', () => ({ useIsMobile: () => h.phone }));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({
    locked: () => h.locked,
    openPaywall: h.openPaywall,
  }),
}));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({ gate: { consented: true } }),
}));
vi.mock('@/hooks/ui/use-barcode-camera-scanner', () => ({
  BARCODE_SCANNER_ELEMENT_ID: 'kallo-barcode-scanner',
  useBarcodeCameraScanner: ({
    onDecode,
  }: {
    onDecode: (code: string, frame: string | null) => void;
  }) => {
    h.onDecode = onDecode;
    h.decoders.add(onDecode);
    return {
      regionRef: vi.fn(),
      cameraStatus: h.cameraStatus,
      cameras: [],
    };
  },
}));
vi.mock('@/hooks/meals/entry/use-ocr-camera', () => ({
  useOcrCamera: () => ({
    videoRef: vi.fn(),
    cameraError: h.labelCameraError,
    torchSupported: h.torchSupported,
    torchEnabled: false,
    setTorch: vi.fn(),
    capturePhoto: h.capturePhoto,
    cameras: [],
    selectedCameraId: null,
    setSelectedCameraId: vi.fn(),
  }),
}));
// Like the real hook, a failed read throws an `OcrScanError` carrying its code.
vi.mock('@/hooks/meals/entry/use-nutrition-ocr', () => {
  class OcrScanError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return {
    OcrScanError,
    useNutritionOcr: () => ({
      scanLabel: async (file: File, onStart?: () => void) => {
        if (h.declineConsent) return null;
        onStart?.();
        try {
          return await h.scanLabel(file);
        } catch (failure) {
          throw new OcrScanError((failure as Error).message);
        }
      },
    }),
  };
});
vi.mock('@/lib/actions/logging/barcode', () => ({
  searchBarcodeAction: vi.fn(),
  stageBarcodeMealAction: vi.fn(),
}));
vi.mock('@/lib/actions/logging/nutrition-ocr', () => ({
  stageOcrMealAction: vi.fn(),
}));
vi.mock('@/lib/actions/meals/confirm-scan-meal', () => ({
  confirmScanMealAction: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import {
  searchBarcodeAction,
  stageBarcodeMealAction,
} from '@/lib/actions/logging/barcode';
import { stageOcrMealAction } from '@/lib/actions/logging/nutrition-ocr';
import { confirmScanMealAction } from '@/lib/actions/meals/confirm-scan-meal';
import type { ParsedBarcodeProduct } from '@/lib/domain/barcode/types';
import enBilling from '@/messages/en/billing.json';
import enLogging from '@/messages/en/logging.json';
import { ScanDialog } from '../dialog';

const coconutWater: ParsedBarcodeProduct = {
  barcode: '8938507849131',
  name: 'Coconut Water',
  brand: 'Coco Xim',
  caloriesKcal: 16,
  proteinG: 0,
  carbohydrateG: 4,
  fatG: 0,
  fiberG: null,
  sodiumMg: 39,
  servingSizeG: 100,
  packageSizeG: 1000,
  amountUnit: 'ml',
  imageUrl: null,
  micronutrients: { calciumMg: 10, potassiumMg: 170 },
};

function open() {
  const onSuccess = vi.fn();
  const onOpenChange = vi.fn();
  const ui = () => (
    <NextIntlClientProvider
      locale="en"
      messages={{ logging: enLogging, billing: enBilling }}
    >
      <ScanDialog
        isOpen
        onOpenChange={onOpenChange}
        selectedDate="2026-09-28"
        onSuccess={onSuccess}
      />
    </NextIntlClientProvider>
  );
  const { rerender } = render(ui());
  const resizeToPhone = () => {
    h.phone = true;
    rerender(ui());
  };
  return { onSuccess, onOpenChange, resizeToPhone, user: userEvent.setup() };
}

async function decode(code = coconutWater.barcode) {
  await act(async () => h.onDecode?.(code, null));
}

function footerButtons() {
  const tabs = screen.getByRole('tablist');
  return screen
    .getAllByRole('button')
    .filter(
      (button) =>
        tabs.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
    )
    .map((button) => button.textContent?.trim() || button.ariaLabel);
}

beforeEach(() => {
  vi.clearAllMocks();
  // clearAllMocks keeps a queued once-value a failed test left behind.
  h.scanLabel.mockReset();
  h.locked = false;
  h.declineConsent = false;
  h.phone = false;
  h.cameraStatus = 'scanning';
  h.labelCameraError = null;
  h.torchSupported = false;
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:label');
  globalThis.URL.revokeObjectURL = vi.fn();
  vi.mocked(searchBarcodeAction).mockResolvedValue({
    success: true,
    data: coconutWater,
  });
  vi.mocked(stageBarcodeMealAction).mockResolvedValue({
    success: true,
    analysisId: 'analysis-1',
  });
  vi.mocked(stageOcrMealAction).mockResolvedValue({
    success: true,
    analysisId: 'analysis-2',
  });
  vi.mocked(confirmScanMealAction).mockResolvedValue({ success: true });
  h.decoders.clear();
});

describe('ScanDialog — barcode', () => {
  it('a caught code rises as the product and logs by barcode', async () => {
    const { user, onSuccess, onOpenChange } = open();
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();

    await decode();
    expect(await screen.findByText('Coconut Water')).toBeVisible();
    expect(screen.getByText('Coco Xim')).toBeVisible();
    expect(screen.getByText('100 ml / serving')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByText('24')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByText('32')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(stageBarcodeMealAction).toHaveBeenCalledWith(
      expect.objectContaining({ barcode: coconutWater.barcode, grams: 200 })
    );
    expect(confirmScanMealAction).toHaveBeenCalledWith({
      analysisId: 'analysis-1',
      mealId: expect.any(String),
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('scales a scanned barcode down to sub-1 fractions (0.75, 2/3, 0.5, 1/3, 0.25)', async () => {
    const { user, onSuccess } = open();
    await decode();
    await screen.findByText('Coconut Water');

    const less = screen.getByRole('button', { name: 'Less' });
    await user.click(less); // 0.75
    expect(screen.getByText('0.75')).toBeVisible();
    await user.click(less); // 2/3
    expect(screen.getByText('2/3')).toBeVisible();
    await user.click(less); // 0.5
    expect(screen.getByText('0.5')).toBeVisible();
    expect(screen.getByText('8')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(stageBarcodeMealAction).toHaveBeenCalledWith(
      expect.objectContaining({ barcode: coconutWater.barcode, grams: 50 })
    );
  });

  it('closing the result goes back to a live camera', async () => {
    const { user } = open();
    await decode();
    await screen.findByText('Coconut Water');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByText('Coconut Water')).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
  });

  it('folds the other nutrients out inside the amount card', async () => {
    const { user } = open();
    await decode();
    const toggle = await screen.findByRole('button', {
      name: 'Other nutrients',
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Calcium')).toBeVisible();
    expect(screen.queryByText('Iron')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add meal' })).toBeVisible();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('types a code: Look up waits for 8 digits', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Type barcode' }));
    const input = screen.getByRole('textbox', { name: 'Type barcode' });
    await user.type(input, '893850');
    expect(input).toHaveValue('8938 50');
    expect(screen.getByRole('button', { name: 'Look up' })).toBeDisabled();
    await user.type(input, '7849131');
    expect(input).toHaveValue('8938 5078 4913 1');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(searchBarcodeAction).toHaveBeenCalledWith({
      barcode: '8938507849131',
    });
    expect(await screen.findByText('Coconut Water')).toBeVisible();
  });

  it('Escape while typing a code leaves the field, not the dialog', async () => {
    const { user, onOpenChange } = open();
    await user.click(screen.getByRole('button', { name: 'Type barcode' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Type barcode' }),
      '8938'
    );
    await user.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(
      screen.queryByRole('textbox', { name: 'Type barcode' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
  });

  it('not found offers the label, and Enter manually logs a typed food', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'not_found',
    });
    const { user, onSuccess } = open();
    await decode();
    expect(
      await screen.findByText('No match for barcode 8938507849131.')
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Scan' })).toBeVisible();
    expect(screen.getByRole('tab', { name: /Barcode/ })).toBeVisible();
    expect(footerButtons()).toEqual([
      'Enter manually',
      'Scan again',
      'Scan label',
    ]);
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Enter manually' }));
    const done = screen.getByRole('button', { name: 'Done' });
    expect(done).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Food name' }), 'Chè');
    await user.type(screen.getByRole('textbox', { name: 'Calories' }), '250');
    await user.type(screen.getByRole('textbox', { name: 'Protein' }), '10');
    await user.type(
      screen.getByRole('textbox', { name: 'Carbohydrates' }),
      '30'
    );
    await user.type(screen.getByRole('textbox', { name: 'Fat' }), '8');
    await user.click(screen.getByRole('button', { name: 'Other nutrients' }));
    await user.type(screen.getByRole('textbox', { name: 'Sodium' }), '0');
    await user.click(done);

    expect(await screen.findByText('Chè')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    const payload = vi.mocked(stageOcrMealAction).mock.calls[0][0];
    expect(payload).toMatchObject({
      productName: 'Chè',
      amount: 100,
      unit: 'g',
      calories: 250,
      sodiumMg: 0,
      confidence: 'low',
    });
    expect(payload).not.toHaveProperty('fiberGrams');
  });

  it('keeps what was typed when the window crosses to phone width', async () => {
    const { user, resizeToPhone } = open();
    await user.click(screen.getByRole('button', { name: 'Enter manually' }));
    await user.type(screen.getByRole('textbox', { name: 'Food name' }), 'Chè');
    await user.type(screen.getByRole('textbox', { name: 'Calories' }), '250');

    resizeToPhone();

    expect(screen.getByRole('textbox', { name: 'Food name' })).toHaveValue(
      'Chè'
    );
    expect(screen.getByRole('textbox', { name: 'Calories' })).toHaveValue(
      '250'
    );
  });

  it('keeps a half-typed barcode when the window crosses to phone width', async () => {
    const { user, resizeToPhone } = open();
    await user.click(screen.getByRole('button', { name: 'Type barcode' }));
    const field = () => screen.getByRole('textbox', { name: 'Type barcode' });
    await user.type(field(), '89385');

    resizeToPhone();

    expect(field()).toHaveValue('8938 5');
  });

  it('a failed camera lookup keeps Scan and offers the same code again', async () => {
    vi.mocked(searchBarcodeAction)
      .mockResolvedValueOnce({ success: false, code: 'server_error' })
      .mockResolvedValueOnce({ success: true, data: coconutWater });
    const { user } = open();
    await decode();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t look up barcode 8938507849131.'
    );
    expect(screen.getByRole('heading', { name: 'Scan' })).toBeVisible();
    expect(screen.getByRole('tab', { name: /Barcode/ })).toBeVisible();
    expect(footerButtons()).toEqual(['Scan again', 'Try again']);
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Coconut Water')).toBeVisible();
    expect(searchBarcodeAction).toHaveBeenCalledTimes(2);
    expect(vi.mocked(searchBarcodeAction).mock.calls[1][0]).toEqual({
      barcode: '8938507849131',
    });
  });

  it('Scan again after a failed camera lookup goes back to the camera', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'server_error',
    });
    const { user } = open();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'Scan again' }));
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('a camera code the service rejects offers only a new scan', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'invalid_input',
    });
    open();
    await decode();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That barcode doesn't look right. Enter digits only."
    );
    expect(footerButtons()).toEqual(['Enter manually', 'Scan again']);
  });

  it('an edit keeps the chosen amount and logs the own numbers', async () => {
    const { user } = open();
    await decode();
    await screen.findByText('Coconut Water');
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const calories = screen.getByRole('textbox', { name: 'Calories' });
    await user.clear(calories);
    await user.type(calories, '20');
    await user.click(screen.getByRole('button', { name: 'Done' }));

    // Back on the result — still two servings (the payload's 200 ml says so).
    await user.click(await screen.findByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(stageOcrMealAction).toHaveBeenCalled());
    expect(stageBarcodeMealAction).not.toHaveBeenCalled();
    expect(vi.mocked(stageOcrMealAction).mock.calls[0][0]).toMatchObject({
      amount: 200,
      unit: 'ml',
      calories: 40,
      calciumMg: 20,
    });
  });

  it('keeps the camera running across renders — one stable decode handler', async () => {
    const { user } = open();
    await user.click(screen.getByRole('button', { name: 'Type barcode' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(h.decoders.size).toBe(1);
  });

  it('a retry is the same meal: one id across attempts', async () => {
    vi.mocked(confirmScanMealAction)
      .mockResolvedValueOnce({ success: false, code: 'server_error' })
      .mockResolvedValueOnce({ success: true });
    const { user, onSuccess } = open();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t confirm the save. Your scan is still here.'
    );
    expect(screen.getByText('Coconut Water')).toBeVisible();
    expect(screen.getByText('24')).toBeVisible();
    expect(confirmScanMealAction).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(
      vi.mocked(stageBarcodeMealAction).mock.calls.map(([input]) => input.grams)
    ).toEqual([150, 150]);

    const ids = vi
      .mocked(confirmScanMealAction)
      .mock.calls.map(([input]) => input.mealId);
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
  });

  it('a plan that lapsed mid-result sends the save to the paywall', async () => {
    vi.mocked(stageOcrMealAction).mockResolvedValue({
      success: false,
      code: 'feature_locked',
    });
    const { user, onOpenChange } = open();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(await screen.findByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(h.openPaywall).toHaveBeenCalledOnce());
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('a failed save keeps the result and says why', async () => {
    vi.mocked(stageBarcodeMealAction).mockResolvedValue({
      success: false,
      code: 'server_error',
    });
    const { user, onSuccess } = open();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'Add meal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.'
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Coconut Water')).toBeVisible();
  });
});

describe('ScanDialog — a typed code', () => {
  async function typeCode(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Type barcode' }));
    const field = screen.getByRole('textbox', { name: 'Type barcode' });
    await user.type(field, '8938507849131');
    return field;
  }

  it('a failed lookup keeps the digits with the reason under the field', async () => {
    vi.mocked(searchBarcodeAction)
      .mockResolvedValueOnce({ success: false, code: 'server_error' })
      .mockResolvedValueOnce({ success: true, data: coconutWater });
    const { user } = open();
    const field = await typeCode(user);
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Couldn’t look up this barcode.');
    expect(field).toHaveValue('8938 5078 4913 1');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAttribute('aria-describedby', alert.id);
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('Coconut Water')).toBeVisible();
    expect(vi.mocked(searchBarcodeAction).mock.calls).toEqual([
      [{ barcode: '8938507849131' }],
      [{ barcode: '8938507849131' }],
    ]);
  });

  it('keeps the specific wait guidance in the field', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'rate_limited',
    });
    const { user } = open();
    await typeCode(user);
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The barcode scanner is busy. Please try again in a moment.'
    );
  });

  it('an edit clears the stale reason', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'server_error',
    });
    const { user } = open();
    const field = await typeCode(user);
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    await screen.findByRole('alert');

    await user.type(field, '{Backspace}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(field).toHaveValue('8938 5078 4913');
    expect(field).toHaveAttribute('aria-invalid', 'false');
  });

  it('one lookup while one is in flight, and Cancel drops its answer', async () => {
    let answer: (value: {
      success: true;
      data: ParsedBarcodeProduct;
    }) => void = () => {};
    vi.mocked(searchBarcodeAction).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    const { user } = open();
    const field = await typeCode(user);
    const lookUp = screen.getByRole('button', { name: 'Look up' });
    await user.click(lookUp);
    expect(lookUp).toHaveAttribute('aria-disabled', 'true');
    await user.click(lookUp);
    await user.type(field, '{Enter}');
    expect(searchBarcodeAction).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await act(async () => answer({ success: true, data: coconutWater }));
    expect(screen.queryByText('Coconut Water')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
  });

  it('ignores the camera while a code is typed, a late read included', async () => {
    const { user } = open();
    const lateRead = h.onDecode;
    const field = await typeCode(user);

    await act(async () => lateRead?.('5000112637922', null));
    await decode('5000112637922');

    expect(searchBarcodeAction).not.toHaveBeenCalled();
    expect(field).toHaveValue('8938 5078 4913 1');
  });

  it('a typed code with no match shows the miss under the camera', async () => {
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'not_found',
    });
    const { user } = open();
    await typeCode(user);
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(
      await screen.findByText('No match for barcode 8938507849131.')
    ).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: 'Type barcode' })
    ).not.toBeInTheDocument();
  });
});

describe('ScanDialog — no camera', () => {
  it('the nutrition camera that will not start offers Upload photo', async () => {
    h.labelCameraError = 'unavailable';
    h.torchSupported = true;
    const { user } = open();
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));

    expect(
      screen.getByText(
        'The camera couldn’t start. Upload a photo of the label.'
      )
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Take photo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Light' })).toBeNull();
    expect(footerButtons()).toEqual(['Enter manually', 'Upload photo']);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('a refused nutrition camera keeps its own guidance', async () => {
    h.labelCameraError = 'permission_denied';
    const { user } = open();
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    expect(
      screen.getByText(
        'Allow camera access in your browser to scan. You can still upload a photo of the label.'
      )
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Take photo' })).toBeNull();
  });

  it('a camera still starting is not a failure', async () => {
    h.torchSupported = true;
    const { user } = open();
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Light' })).toBeVisible();
  });

  it('a barcode camera that will not start points to typing the code', () => {
    h.cameraStatus = 'error';
    open();
    expect(
      screen.getByText(
        'The camera could not start. You can still type the barcode or enter the food.'
      )
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
  });
});

describe('ScanDialog — an unconfirmed save', () => {
  const desktop = (touch: boolean) => {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: touch,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
  };

  const original = window.matchMedia;
  const pointerCapture = Object.getOwnPropertyDescriptor(
    Element.prototype,
    'setPointerCapture'
  );

  beforeEach(() => {
    vi.mocked(confirmScanMealAction).mockResolvedValue({
      success: false,
      code: 'server_error',
    });
  });

  afterEach(() => {
    window.matchMedia = original;
    if (pointerCapture) {
      Object.defineProperty(
        Element.prototype,
        'setPointerCapture',
        pointerCapture
      );
    } else {
      delete (Element.prototype as Partial<Element>).setPointerCapture;
    }
  });

  async function failSave(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Add meal' }));
    await screen.findByRole('alert');
  }

  it('on a computer also shows one short toast clear of the dialog', async () => {
    desktop(false);
    const { user } = open();
    await decode();
    await failSave(user);

    expect(toast.error).toHaveBeenCalledOnce();
    const [message, options] = vi.mocked(toast.error).mock.calls[0];
    expect(options).toEqual({ id: 'scan-save-unconfirmed' });
    const { container } = render(message as ReactElement);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(container).toHaveTextContent('Couldn’t confirm the save.');
    expect(document.querySelector('[data-scan-dialog]')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
  });

  it('no toast when it would cover the dialog', async () => {
    desktop(false);
    const { user } = open();
    await decode();
    const dialog = document.querySelector('[data-scan-dialog]') as HTMLElement;
    dialog.getBoundingClientRect = () =>
      ({
        right: window.innerWidth - 100,
        bottom: window.innerHeight - 40,
      }) as DOMRect;
    await failSave(user);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('no toast on a touch screen or tablet', async () => {
    desktop(true);
    const { user } = open();
    await decode();
    await failSave(user);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('no toast on a phone', async () => {
    desktop(false);
    h.phone = true;
    Element.prototype.setPointerCapture = vi.fn();
    const { user } = open();
    await decode();
    await failSave(user);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t confirm the save. Your scan is still here.'
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('a save that never reached the server is unconfirmed too', async () => {
    desktop(false);
    vi.mocked(stageBarcodeMealAction).mockRejectedValue(new Error('offline'));
    const { user } = open();
    await decode();
    await failSave(user);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t confirm the save. Your scan is still here.'
    );
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it('a save stopped at the sharing choice says it did not save', async () => {
    desktop(false);
    h.ensureChoice.mockRejectedValueOnce(new Error('cancelled'));
    const { user } = open();
    await decode();
    await failSave(user);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save the meal'
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(stageBarcodeMealAction).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add meal' })).toBeEnabled();
  });

  it('a refused save keeps its own reason and no toast', async () => {
    desktop(false);
    vi.mocked(stageBarcodeMealAction).mockResolvedValue({
      success: false,
      code: 'rate_limited',
    });
    const { user } = open();
    await decode();
    await failSave(user);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The barcode scanner is busy. Please try again in a moment.'
    );
    expect(toast.error).not.toHaveBeenCalled();
    expect(confirmScanMealAction).not.toHaveBeenCalled();
  });
});

describe('ScanDialog — reopening', () => {
  it('a saved result is not waiting when the dialog opens again', async () => {
    const onSuccess = vi.fn();
    const onOpenChange = vi.fn();
    const tree = (isOpen: boolean) => (
      <NextIntlClientProvider
        locale="en"
        messages={{ logging: enLogging, billing: enBilling }}
      >
        <ScanDialog
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          selectedDate="2026-09-28"
          onSuccess={onSuccess}
        />
      </NextIntlClientProvider>
    );
    const { rerender } = render(tree(true));
    const user = userEvent.setup();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'More' }));
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());

    rerender(tree(false));
    rerender(tree(true));
    expect(
      await screen.findByRole('button', { name: 'Type barcode' })
    ).toBeVisible();
    expect(screen.queryByText('Coconut Water')).not.toBeInTheDocument();
  });
});

describe('ScanDialog — Premium', () => {
  it('a free account meets the paywall on the label mode and Enter manually', async () => {
    h.locked = true;
    const { user, onOpenChange } = open();
    expect(screen.queryByText('Premium')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(h.openPaywall).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Enter manually' }));
    expect(h.openPaywall).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('New food')).not.toBeInTheDocument();
  });
});

describe('ScanDialog — no match on a free plan', () => {
  it('keeps the code, makes Scan again primary and marks nothing as Premium', async () => {
    h.locked = true;
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'not_found',
    });
    const { user, onOpenChange } = open();
    await decode();

    expect(
      await screen.findByText('No match for barcode 8938507849131.')
    ).toBeVisible();
    expect(footerButtons()).toEqual([
      'Enter manually',
      'Scan label',
      'Scan again',
    ]);
    expect(document.querySelector('.lucide-lock')).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Scan label' }));
    expect(h.openPaywall).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Scan again goes back to the camera', async () => {
    h.locked = true;
    vi.mocked(searchBarcodeAction).mockResolvedValue({
      success: false,
      code: 'not_found',
    });
    const { user } = open();
    await decode();
    await user.click(await screen.findByRole('button', { name: 'Scan again' }));
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
    expect(h.openPaywall).not.toHaveBeenCalled();
  });
});

describe('ScanDialog — nutrition label', () => {
  const photo = new File(['x'], 'label.png', { type: 'image/png' });
  const NO_TABLE =
    'No nutrition numbers found. Get the whole table or menu in the photo.';

  it('reads a picked photo at once and logs the extracted table', async () => {
    h.scanLabel.mockResolvedValue({
      basis: 'per_100g',
      confidence: 'high',
      labelEvidence: '',
      productName: 'Bánh quy Cosy',
      servingSize: { value: 30, unit: 'g' },
      servingSizeDescription: null,
      servingsPerContainer: 5,
      per100g: {
        calories: 480,
        proteinGrams: 6,
        carbsGrams: 62,
        fatGrams: 22,
        sodiumMg: 320,
      },
    });
    const { user, onSuccess } = open();
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    await user.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      photo
    );

    expect(await screen.findByText('Bánh quy Cosy')).toBeVisible();
    expect(screen.getByText('From the label')).toBeVisible();
    expect(screen.getByText('30 g / serving')).toBeVisible();
    expect(screen.getByText('144')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Add meal' }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(vi.mocked(stageOcrMealAction).mock.calls[0][0]).toMatchObject({
      productName: 'Bánh quy Cosy',
      amount: 30,
      unit: 'g',
      confidence: 'high',
      calories: 144,
    });
  });

  it.each([
    ['menu', 'From the menu'],
    ['estimate', 'Estimated: no readable table'],
  ] as const)(
    'a %s read says where its numbers came from',
    async (origin, subtitle) => {
      h.scanLabel.mockResolvedValueOnce({
        origin,
        basis: 'per_100ml',
        confidence: 'low',
        labelEvidence: 'Cola Zero 330 ml',
        productName: 'Cola Zero',
        servingSize: { value: 330, unit: 'ml' },
        servingSizeDescription: null,
        servingsPerContainer: null,
        per100ml: {
          calories: 0.3,
          proteinGrams: 0,
          carbsGrams: 0,
          fatGrams: 0,
        },
      });
      const { user } = open();
      await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
      await user.upload(
        document.querySelector('input[type="file"]') as HTMLInputElement,
        photo
      );

      expect(await screen.findByText('Cola Zero')).toBeVisible();
      expect(screen.getByText(subtitle)).toBeVisible();
      expect(screen.queryByText('From the label')).toBeNull();
    }
  );

  async function pickPhoto(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    await user.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      photo
    );
  }

  it('a photo with no table says so, retakes, or goes to the barcode', async () => {
    h.scanLabel.mockRejectedValue(new Error('no_label_detected'));
    const { user } = open();
    await pickPhoto(user);

    expect(await screen.findByText(NO_TABLE)).toBeVisible();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(footerButtons()).toEqual([
      'Enter manually',
      'Scan barcode',
      'Retake photo',
    ]);
    await user.click(screen.getByRole('button', { name: 'Retake photo' }));
    expect(screen.getByRole('button', { name: 'Upload photo' })).toBeVisible();

    await user.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      photo
    );
    await user.click(
      await screen.findByRole('button', { name: 'Scan barcode' })
    );
    expect(screen.getByRole('button', { name: 'Type barcode' })).toBeVisible();
  });

  it('a read the user already left never fails the next session', async () => {
    let fail: (reason: Error) => void = () => {};
    h.scanLabel.mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = reject;
      })
    );
    const { user } = open();
    await pickPhoto(user);
    expect(await screen.findByText('Reading the photo')).toBeVisible();

    // Mid-read the tools are hidden; the way out is closing the sheet. The
    // dialog stays mounted, so the next session starts in the same instance.
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('tab', { name: /Nutrition/ }));
    await act(async () => fail(new Error('no_label_detected')));

    expect(screen.queryByText(NO_TABLE)).toBeNull();
    expect(screen.queryByText('Reading the photo')).toBeNull();
    expect(screen.getByRole('button', { name: 'Upload photo' })).toBeVisible();
  });

  it("an abandoned photo's late failure never renames the current one", async () => {
    let failFirst: (reason: Error) => void = () => {};
    h.scanLabel
      .mockReturnValueOnce(
        new Promise((_, reject) => {
          failFirst = reject;
        })
      )
      .mockRejectedValueOnce(new Error('no_label_detected'));
    const { user } = open();
    await pickPhoto(user);
    // Mid-read the tools are hidden: photo A is abandoned by closing, and
    // photo B is picked in the next session.
    await user.keyboard('{Escape}');
    await pickPhoto(user);
    expect(await screen.findByText(NO_TABLE)).toBeVisible();

    await act(async () => failFirst(new Error('rate_limited')));
    expect(screen.getByText(NO_TABLE)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('a busy service offers the same photo again', async () => {
    h.scanLabel
      .mockRejectedValueOnce(new Error('rate_limited'))
      .mockResolvedValueOnce({
        basis: 'per_100g',
        confidence: 'high',
        labelEvidence: '',
        productName: 'Bánh quy Cosy',
        servingSize: null,
        servingSizeDescription: null,
        servingsPerContainer: null,
        per100g: {
          calories: 480,
          proteinGrams: 6,
          carbsGrams: 62,
          fatGrams: 22,
        },
      });
    const { user } = open();
    await pickPhoto(user);
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Bánh quy Cosy')).toBeVisible();
    expect(h.scanLabel).toHaveBeenCalledTimes(2);
  });

  it('a failed service keeps the photo and reads the same one again', async () => {
    h.scanLabel
      .mockRejectedValueOnce(new Error('server_error'))
      .mockReturnValueOnce(new Promise(() => {}));
    const { user } = open();
    await pickPhoto(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t read the photo. Try again with the same photo.'
    );
    expect(screen.getByRole('heading', { name: 'Scan' })).toBeVisible();
    expect(footerButtons()).toEqual(['Retake photo', 'Try again']);
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Reading the photo')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(h.scanLabel).toHaveBeenCalledTimes(2);
    expect(h.scanLabel.mock.calls[1][0]).toBe(photo);
  });

  it('a repeated consent refusal keeps the photo and retries only through consent', async () => {
    h.scanLabel.mockRejectedValueOnce(new Error('ai_consent_required'));
    const { user } = open();
    await pickPhoto(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t confirm AI access. Your photo is still here.'
    );
    expect(footerButtons()).toEqual(['Retake photo', 'Try again']);
    expect(toast.error).not.toHaveBeenCalled();

    h.declineConsent = true;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t confirm AI access. Your photo is still here.'
    );
    expect(h.scanLabel).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Retake photo' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Not now on the first ask sends nothing and brings the camera back', async () => {
    h.declineConsent = true;
    const { user } = open();
    await pickPhoto(user);

    expect(screen.queryByText('Reading the photo')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(h.scanLabel).not.toHaveBeenCalled();
  });
});
