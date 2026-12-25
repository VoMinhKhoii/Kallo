// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOBILE_QUERY } from '@/lib/core/ui/breakpoints';
import { TOUCH_SHEET_QUERY, useTouchSheet } from '../use-touch-sheet';

function stubMatchMedia(matches: (query: string) => boolean) {
  const asked: string[] = [];
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      asked.push(query);
      return {
        matches: matches(query),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      };
    })
  );
  return asked;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useTouchSheet', () => {
  it('covers tablets up to 1023.98px and any coarse primary pointer, not the phone shell breakpoint', () => {
    expect(TOUCH_SHEET_QUERY).toBe('(max-width: 1023.98px), (pointer: coarse)');
    expect(TOUCH_SHEET_QUERY).not.toBe(MOBILE_QUERY);
  });

  it('opens the sheet when the phone-or-tablet query matches', () => {
    const asked = stubMatchMedia((query) => query === TOUCH_SHEET_QUERY);
    const { result } = renderHook(() => useTouchSheet());
    expect(result.current).toBe(true);
    expect(asked).toContain(TOUCH_SHEET_QUERY);
  });

  it('keeps the desktop composer when it does not', () => {
    stubMatchMedia(() => false);
    const { result } = renderHook(() => useTouchSheet());
    expect(result.current).toBe(false);
  });
});
