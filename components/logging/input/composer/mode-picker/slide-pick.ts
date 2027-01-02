import type { PointerEvent } from 'react';

type MenuPointer = PointerEvent<HTMLDivElement>;

export function watchMenuRoom(menu: HTMLElement) {
  const measure = () => {
    menu.style.touchAction =
      menu.scrollHeight > menu.clientHeight ? 'pan-y' : 'none';
  };
  measure();
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(measure);
  observer.observe(menu);
  return () => observer.disconnect();
}

function highlight(menu: HTMLElement, row?: HTMLButtonElement) {
  const before = menu.querySelector('[data-highlighted]');
  if (before === row) return;
  before?.removeAttribute('data-highlighted');
  row?.setAttribute('data-highlighted', '');
}

function follow({ currentTarget: menu, clientX, clientY }: MenuPointer) {
  const row = menu.ownerDocument
    .elementFromPoint(clientX, clientY)
    ?.closest('button');
  const active = row && menu.contains(row) ? row : undefined;
  highlight(menu, active);
  return active;
}

function suppressTap(event: Event) {
  if (event.cancelable) event.preventDefault();
}

export const slidePick = {
  onPointerDown(event: MenuPointer) {
    const menu = event.currentTarget;
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      !menu.setPointerCapture ||
      !menu.ownerDocument.elementFromPoint
    )
      return;
    if (event.pointerType === 'touch')
      event.target.addEventListener('touchend', suppressTap, {
        passive: false,
        once: true,
      });
    menu.setPointerCapture(event.pointerId);
    follow(event);
  },
  onPointerMove(event: MenuPointer) {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) follow(event);
  },
  onLostPointerCapture(event: MenuPointer) {
    highlight(event.currentTarget);
  },
  onPointerUp(event: MenuPointer) {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId))
      follow(event)?.click();
  },
};
