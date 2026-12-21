'use client';

import { type RefObject, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const BREATHING_ROOM = 16;
const LEAD = 160;

export function useHeaderStoreBadge(
  rowRef: RefObject<HTMLElement | null>,
  slotRef: RefObject<HTMLElement | null>
): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const measure = () => {
      const row = rowRef.current;
      const slot = slotRef.current;
      return !!row && !!slot && pastStoreActions() && roomFor(row, slot);
    };
    let current = measure();
    const sync = () => {
      const next = measure();
      if (next === current) return;
      current = next;
      flushSync(() => setShown(next));
    };
    setShown(current);
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      window.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [rowRef, slotRef]);

  return shown;
}

function pastStoreActions(): boolean {
  const actions = Array.from(
    document.querySelectorAll('[data-store-actions]'),
    (element) => element.getBoundingClientRect()
  ).filter((rect) => rect.height > 0);
  const inView = actions.some(
    (rect) => rect.bottom > -LEAD && rect.top < window.innerHeight + LEAD
  );
  return !inView && actions.some((rect) => rect.bottom <= -LEAD);
}

function roomFor(row: HTMLElement, slot: HTMLElement): boolean {
  const style = getComputedStyle(row);
  const padding =
    Number.parseFloat(style.paddingLeft) +
    Number.parseFloat(style.paddingRight);
  const used = Array.from(row.children).reduce(
    (sum, child) => sum + (child as HTMLElement).offsetWidth,
    0
  );
  const free = row.clientWidth - padding - used + slot.offsetWidth;
  const badge = (slot.firstElementChild as HTMLElement | null)?.scrollWidth;
  return badge !== undefined && free >= badge + BREATHING_ROOM;
}
