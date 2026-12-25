'use client';

import { useRef } from 'react';

function openerOf(active: Element | null): HTMLElement | null {
  if (!(active instanceof HTMLElement) || active === document.body) {
    return null;
  }
  const popup = active.closest('[role="menu"], [role="dialog"]');
  if (popup?.id) {
    const control = document.querySelector(
      `[aria-controls="${CSS.escape(popup.id)}"]`
    );
    if (control instanceof HTMLElement) return control;
  }
  return active;
}

let clickedOpener: HTMLElement | null = null;

export function rememberSettingsOpener(clicked: Element) {
  clickedOpener = openerOf(clicked);
}

export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);

  return {
    onOpenAutoFocus(event: Event) {
      opener.current = clickedOpener ?? openerOf(document.activeElement);
      clickedOpener = null;
      event.preventDefault();
      (event.currentTarget as HTMLElement).focus();
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      const target = opener.current;
      opener.current = null;
      if (target?.isConnected) target.focus();
    },
  };
}
