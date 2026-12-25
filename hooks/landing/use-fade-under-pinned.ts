'use client';

import { type RefObject, useRef } from 'react';
import { useScrollFrame } from './use-scroll-frame';

export function useFadeUnderPinned(
  target: RefObject<HTMLElement | null>,
  pinnedRem: number
): void {
  const rem = useRef(16);

  useScrollFrame(() => {
    const element = target.current;
    if (!element) return;
    rem.current = Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize
    );
    const line = pinnedRem * rem.current + 10;
    element.style.setProperty(
      '--under-heading',
      `${Math.max(0, line - element.getBoundingClientRect().top)}px`
    );
  });
}
