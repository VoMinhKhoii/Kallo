'use client';

import { type RefObject, useState } from 'react';
import { useScrollFrame } from './use-scroll-frame';

const BREATHING_ROOM = 16;

export function useHeaderStoreBadge(
  headerRef: RefObject<HTMLElement | null>,
  rowRef: RefObject<HTMLElement | null>,
  slotRef: RefObject<HTMLElement | null>
): boolean {
  const [shown, setShown] = useState(false);

  useScrollFrame(() => {
    const header = headerRef.current;
    const row = rowRef.current;
    const slot = slotRef.current;
    if (!header || !row || !slot) return;
    setShown(pastStoreActions(header) && roomFor(row, slot));
  });

  return shown;
}

function pastStoreActions(header: HTMLElement): boolean {
  const headerBottom = header.getBoundingClientRect().bottom;
  const actions = Array.from(
    document.querySelectorAll('[data-store-actions]'),
    (element) => element.getBoundingClientRect()
  ).filter((rect) => rect.height > 0);
  const inView = actions.some(
    (rect) => rect.bottom > headerBottom && rect.top < window.innerHeight
  );
  return !inView && actions.some((rect) => rect.bottom <= headerBottom);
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
