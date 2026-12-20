'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';

const PULL_TRIGGER = 64;
const PULL_MAX = 96;
const PULL_RESISTANCE = 0.5;
const AXIS_LOCK = 6;
const TOUCH_LAYOUT = '(max-width: 1023.98px), (pointer: coarse)';

export function usePullToRefresh(
  ref: RefObject<HTMLElement | null>,
  onRefresh: () => Promise<unknown>
) {
  const [pull, setPull] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refresh = useRef(onRefresh);
  const refreshing = useRef(false);

  useEffect(() => {
    refresh.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let distance = 0;

    const reset = () => {
      start = null;
      pulling = false;
      distance = 0;
      setPull(0);
    };

    const onStart = (event: TouchEvent) => {
      start = null;
      if (
        refreshing.current ||
        event.touches.length !== 1 ||
        element.scrollTop > 0 ||
        !window.matchMedia(TOUCH_LAYOUT).matches
      ) {
        return;
      }
      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
      pulling = false;
      distance = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const touch = event.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!pulling) {
        if (Math.abs(dx) < AXIS_LOCK && Math.abs(dy) < AXIS_LOCK) return;
        if (dy <= 0 || Math.abs(dx) > dy || element.scrollTop > 0) {
          start = null;
          return;
        }
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      distance = Math.min(Math.max(dy, 0) * PULL_RESISTANCE, PULL_MAX);
      setPull(distance);
    };

    const onEnd = () => {
      if (!pulling) {
        start = null;
        return;
      }
      const reached = distance >= PULL_TRIGGER;
      reset();
      if (!reached || refreshing.current) return;
      refreshing.current = true;
      setIsRefreshing(true);
      refresh
        .current()
        .catch(() => undefined)
        .finally(() => {
          refreshing.current = false;
          setIsRefreshing(false);
        });
    };

    element.addEventListener('touchstart', onStart, { passive: true });
    element.addEventListener('touchmove', onMove, { passive: false });
    element.addEventListener('touchend', onEnd);
    element.addEventListener('touchcancel', reset);
    return () => {
      element.removeEventListener('touchstart', onStart);
      element.removeEventListener('touchmove', onMove);
      element.removeEventListener('touchend', onEnd);
      element.removeEventListener('touchcancel', reset);
    };
  }, [ref]);

  return {
    pull,
    progress: Math.min(pull / PULL_TRIGGER, 1),
    isRefreshing,
  };
}
