'use client';

import { useSearchParams } from 'next/navigation';
import type { MouseEvent } from 'react';
import { isPlainClick } from '@/lib/core/ui/plain-click';
import {
  parseSettingsPage,
  SETTINGS_PARAM,
  type SettingsPageId,
} from '@/lib/domain/settings/pages';
import { rememberSettingsOpener } from './use-return-focus';

const PUSHED_MARK = 'kalloSettingsPushed';

function isPushedEntry(): boolean {
  return window.history.state?.[PUSHED_MARK] === true;
}

function writeParam(value: string | null, mode: 'push' | 'replace') {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(SETTINGS_PARAM);
  else url.searchParams.set(SETTINGS_PARAM, value);
  if (mode === 'push') {
    window.history.pushState({ [PUSHED_MARK]: true }, '', url);
  } else {
    window.history.replaceState({ [PUSHED_MARK]: isPushedEntry() }, '', url);
  }
}

export function useSettingsDialog() {
  const raw = useSearchParams()?.get(SETTINGS_PARAM) ?? null;

  return {
    isOpen: raw !== null,
    page: parseSettingsPage(raw),
    open(page?: SettingsPageId) {
      writeParam(page ?? '', 'push');
    },
    show(page: SettingsPageId | null) {
      writeParam(page ?? '', 'replace');
    },
    close() {
      if (isPushedEntry()) {
        window.history.back();
      } else {
        writeParam(null, 'replace');
      }
    },
  };
}

export function useSettingsLink(onOpen?: () => void) {
  const { isOpen, open } = useSettingsDialog();

  return {
    isOpen,
    href: '/settings',
    onClick(event: MouseEvent<HTMLAnchorElement>) {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      rememberSettingsOpener(event.currentTarget);
      onOpen?.();
      open();
    },
  };
}
