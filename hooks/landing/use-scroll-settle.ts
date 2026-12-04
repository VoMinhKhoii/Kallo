'use client';

import type { RefObject } from 'react';
import { useScrollFrame } from './use-scroll-frame';

const SETTLED_AT = 0.2;

export function useScrollSettle(
  ref: RefObject<HTMLElement | null>,
  from: number
): void {
  useScrollFrame(() => {
    const element = ref.current;
    if (
      !element ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const { top } = element.getBoundingClientRect();
    const screen = window.innerHeight;
    const start = Math.min(top + window.scrollY, screen);
    const end = screen * SETTLED_AT;
    const remaining = Math.min(1, Math.max(0, (top - end) / (start - end)));
    element.style.setProperty('--settle', String(1 + (from - 1) * remaining));
  });
}
