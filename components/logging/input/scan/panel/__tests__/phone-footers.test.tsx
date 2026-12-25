// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScanMissFooter } from '../state-panel';
import { TypeBarcodeFooter } from '../type-barcode';

const h = vi.hoisted(() => ({ phone: false }));

vi.mock('../../frame/shell', () => ({ useScanOnPhone: () => h.phone }));

afterEach(() => {
  h.phone = false;
});

function typeBarcode() {
  render(
    <TypeBarcodeFooter
      value="8938 5078 4913 12"
      pending={false}
      error="Couldn’t look up this barcode."
      onValue={vi.fn()}
      onCancel={vi.fn()}
      onLookUp={vi.fn()}
    />
  );
  return {
    field: screen.getByRole('textbox', { name: 'typeBarcode' }),
    error: screen.getByRole('alert'),
    cancel: screen.getByRole('button', { name: 'cancel' }),
  };
}

function follows(a: Element, b: Element) {
  return Boolean(
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
  );
}

describe('TypeBarcodeFooter', () => {
  it('on a phone stacks the full-width field, its error, then the buttons', () => {
    h.phone = true;
    const { field, error, cancel } = typeBarcode();

    expect(field).toHaveValue('8938 5078 4913 12');
    expect(field).not.toHaveClass('flex-1');
    expect(cancel.parentElement).not.toBe(field.parentElement);
    expect(follows(field, error)).toBe(true);
    expect(follows(error, cancel)).toBe(true);
  });

  it('on a computer keeps the field and buttons in one row, the error under it', () => {
    const { field, error, cancel } = typeBarcode();

    expect(field).toHaveClass('flex-1');
    expect(cancel.parentElement).toBe(field.parentElement);
    expect(follows(cancel, error)).toBe(true);
  });
});

describe('ScanMissFooter', () => {
  it.each([true, false])(
    'names Enter manually in visible text, locked or not (phone %s)',
    (phone) => {
      h.phone = phone;
      render(
        <ScanMissFooter
          primary={{ label: 'Scan again', onClick: vi.fn() }}
          secondary={{ label: 'Scan label', onClick: vi.fn(), locked: true }}
          enterManually={{ onClick: vi.fn(), locked: true }}
        />
      );

      const manual = screen.getByRole('button', { name: 'enterManually' });
      expect(manual).toHaveTextContent('enterManually');
      expect(manual.querySelector('.sr-only')).toBeNull();
    }
  );
});
