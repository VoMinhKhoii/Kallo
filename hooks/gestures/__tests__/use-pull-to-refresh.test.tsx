// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePullToRefresh } from '@/hooks/gestures/use-pull-to-refresh';

function touch(
  element: HTMLElement,
  type: string,
  point?: { x: number; y: number }
) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'touches', {
    value: point ? [{ clientX: point.x, clientY: point.y }] : [],
  });
  act(() => {
    element.dispatchEvent(event);
  });
  return event;
}

function drag(element: HTMLElement, to: { x: number; y: number }) {
  touch(element, 'touchstart', { x: 100, y: 100 });
  const move = touch(element, 'touchmove', to);
  touch(element, 'touchend');
  return move;
}

function setup(onRefresh = vi.fn(() => new Promise<void>(() => {}))) {
  const element = document.createElement('div');
  document.body.append(element);
  const ref = { current: element };
  const view = renderHook(() => usePullToRefresh(ref, onRefresh));
  return { element, onRefresh, view };
}

let touchLayout = true;

beforeEach(() => {
  touchLayout = true;
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: touchLayout }))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('usePullToRefresh', () => {
  it('refreshes once a pull from the top passes the trigger and holds while it runs', () => {
    const { element, onRefresh, view } = setup();

    const move = drag(element, { x: 100, y: 260 });

    expect(move.defaultPrevented).toBe(true);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(view.result.current.isRefreshing).toBe(true);
    expect(view.result.current.pull).toBe(0);
  });

  it('ignores a second pull while the first refresh is still running', () => {
    const { element, onRefresh } = setup();

    drag(element, { x: 100, y: 260 });
    drag(element, { x: 100, y: 260 });

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('lets go when the refresh settles, even after a failure', async () => {
    const { element, view } = setup(vi.fn(() => Promise.reject(new Error())));

    drag(element, { x: 100, y: 260 });
    await act(async () => {});

    expect(view.result.current.isRefreshing).toBe(false);
  });

  it('does nothing for a short pull', () => {
    const { element, onRefresh } = setup();

    drag(element, { x: 100, y: 150 });

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('leaves the list scrolling when it is not at the top', () => {
    const { element, onRefresh } = setup();
    element.scrollTop = 40;

    const move = drag(element, { x: 100, y: 260 });

    expect(move.defaultPrevented).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('leaves a sideways swipe alone', () => {
    const { element, onRefresh } = setup();

    const move = drag(element, { x: 260, y: 140 });

    expect(move.defaultPrevented).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('has no gesture on a desktop layout', () => {
    touchLayout = false;
    const { element, onRefresh } = setup();

    const move = drag(element, { x: 100, y: 260 });

    expect(move.defaultPrevented).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
