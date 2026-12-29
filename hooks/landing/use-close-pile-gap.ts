'use client';

import { type RefObject, useEffect } from 'react';

export function useClosePileGap(
  section: RefObject<HTMLElement | null>,
  pile: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    const host = section.current;
    const box = pile.current?.lastElementChild as HTMLElement | null;
    const card = box?.querySelector<HTMLElement>('[data-stack-card]');
    if (!host || !box || !card) return;

    const measure = () => {
      if (!window.matchMedia('(min-width: 48rem)').matches) {
        host.style.marginBottom = '';
        return;
      }
      const spare = box.offsetHeight - card.offsetHeight;
      const margin = Number.parseFloat(getComputedStyle(box).marginBottom);
      const padding = Number.parseFloat(getComputedStyle(host).paddingBottom);
      host.style.marginBottom = `${-(spare + margin + padding)}px`;
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(card);
    return () => observer.disconnect();
  }, [section, pile]);
}
