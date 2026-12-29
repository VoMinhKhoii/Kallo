// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SCAN_NARROW, ScanMorph } from '../morph';

const startWidth = window.innerWidth;

function resizeTo(width: number) {
  act(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: width,
    });
    window.dispatchEvent(new Event('resize'));
  });
}

function view(wide: boolean) {
  return (
    <ScanMorph wide={wide} camera={null}>
      <p>column</p>
    </ScanMorph>
  );
}

describe('ScanMorph', () => {
  afterEach(() => resizeTo(startWidth));

  it('keeps the wide dialog inside the window as it is resized', () => {
    resizeTo(1280);
    render(view(true));
    const column = screen.getByText('column').parentElement as HTMLElement;
    const root = column.parentElement as HTMLElement;
    expect(root.style.width).toBe('880px');
    expect(column.style.marginLeft).toBe('420px');

    resizeTo(800);
    expect(root.style.width).toBe('768px');
    expect(column.style.marginLeft).toBe('367px');
    expect(column.style.width).toBe('401px');
  });

  it('lays the narrow column out at its own width from the first frame', () => {
    resizeTo(1280);
    const { rerender } = render(view(true));
    rerender(view(false));
    const column = screen.getByText('column').parentElement as HTMLElement;
    expect(column.style.width).toBe(`${SCAN_NARROW}px`);
    expect(column.style.marginLeft).toBe('0px');
  });
});
