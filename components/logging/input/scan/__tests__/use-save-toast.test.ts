import { describe, expect, it } from 'vitest';
import { toastClearsDialog } from '../use-save-toast';

const centred = (
  viewport: { width: number; height: number },
  size: { width: number; height: number }
) => ({
  right: (viewport.width + size.width) / 2,
  bottom: (viewport.height + size.height) / 2,
});

describe('toastClearsDialog', () => {
  it('clears a result dialog beside it on a wide screen', () => {
    const viewport = { width: 1240, height: 820 };
    expect(
      toastClearsDialog(
        centred(viewport, { width: 448, height: 420 }),
        viewport
      )
    ).toBe(true);
  });

  it('clears a dialog that ends above it on a small laptop screen', () => {
    const viewport = { width: 1024, height: 650 };
    expect(
      toastClearsDialog(
        centred(viewport, { width: 448, height: 420 }),
        viewport
      )
    ).toBe(true);
  });

  it('gives way to a dialog that reaches its corner', () => {
    const viewport = { width: 1024, height: 650 };
    expect(
      toastClearsDialog(
        centred(viewport, { width: 760, height: 600 }),
        viewport
      )
    ).toBe(false);
  });

  it('keeps an 8px gap from the toast', () => {
    const viewport = { width: 1000, height: 700 };
    const toastLeft = 1000 - 24 - 356 - 8;
    const toastTop = 700 - 24 - 64 - 8;
    expect(toastClearsDialog({ right: toastLeft, bottom: 700 }, viewport)).toBe(
      true
    );
    expect(
      toastClearsDialog(
        { right: toastLeft + 1, bottom: toastTop + 1 },
        viewport
      )
    ).toBe(false);
    expect(toastClearsDialog({ right: 1000, bottom: toastTop }, viewport)).toBe(
      true
    );
  });
});
