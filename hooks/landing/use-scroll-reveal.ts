'use client';

import { type RefObject, useEffect } from 'react';

export function useScrollReveal(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const blocks = root.current?.querySelectorAll<HTMLElement>('[data-reveal]');
    if (!blocks?.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = 'shown';
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '-80px' }
    );

    for (const block of blocks) {
      if (block.dataset.reveal === 'shown') continue;
      if (block.getBoundingClientRect().top < window.innerHeight) {
        if (block.dataset.reveal === 'pending') block.dataset.reveal = 'shown';
        continue;
      }
      block.dataset.reveal = 'pending';
      observer.observe(block);
    }

    return () => observer.disconnect();
  }, [root]);
}
