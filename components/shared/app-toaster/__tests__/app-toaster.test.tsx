// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ toaster: vi.fn() }));

vi.mock('@/components/ui/sonner', () => ({
  Toaster: (props: unknown) => {
    mocks.toaster(props);
    return null;
  },
}));

import { AppToaster } from '../app-toaster';

function lastProps() {
  return mocks.toaster.mock.lastCall?.[0] as {
    position: string;
    expand?: boolean;
    offset: Record<string, string>;
    mobileOffset: Record<string, string>;
  };
}

describe('AppToaster', () => {
  let matches: boolean;
  let listeners: EventListener[];
  const original = window.matchMedia;

  beforeEach(() => {
    mocks.toaster.mockClear();
    matches = false;
    listeners = [];
    window.matchMedia = vi.fn(
      (query: string): MediaQueryList => ({
        matches,
        media: query,
        onchange: null,
        addEventListener: (_: string, fn: EventListener) => {
          listeners.push(fn);
        },
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: () => false,
      })
    );
  });

  afterEach(() => {
    window.matchMedia = original;
  });

  it('treats tablets and touch screens as the top-toast layout', () => {
    render(<AppToaster />);
    expect(window.matchMedia).toHaveBeenCalledWith(
      '(max-width: 1023.98px), (pointer: coarse)'
    );
  });

  it('pins toasts to the top centre, below the safe area, on phones and tablets', () => {
    matches = true;
    render(<AppToaster />);

    expect(lastProps().position).toBe('top-center');
    expect(lastProps().offset.top).toBe(
      'calc(env(safe-area-inset-top) + 12px)'
    );
    expect(lastProps().mobileOffset.top).toBe(
      'calc(env(safe-area-inset-top) + 12px)'
    );
  });

  it('keeps desktop toasts bottom right, above any docked composer', () => {
    render(<AppToaster />);

    expect(lastProps().position).toBe('bottom-right');
    expect(lastProps().offset.bottom).toBe('var(--kallo-toast-bottom, 24px)');
  });

  it.each([
    { width: 320, touchLayout: true, position: 'top-center' },
    { width: 1280, touchLayout: false, position: 'bottom-right' },
  ])('keeps stacked toasts expanded so every action stays reachable at $width px', ({
    touchLayout,
    position,
  }) => {
    matches = touchLayout;
    render(<AppToaster />);

    expect(lastProps().position).toBe(position);
    expect(lastProps().expand).toBe(true);
  });

  it('moves with the viewport', () => {
    render(<AppToaster />);
    expect(lastProps().position).toBe('bottom-right');

    matches = true;
    act(() => {
      for (const fn of listeners) fn(new Event('change'));
    });

    expect(lastProps().position).toBe('top-center');
  });
});
