'use client';

import { useCallback, useRef, useState } from 'react';
import {
  parseSlashToken,
  type RelogCandidate,
  type SlashToken,
} from '@/lib/domain/logging/relog/relog';

export interface SlashPickerApi {
  isOpen: boolean;
  query: string;
  highlighted: number;
  setHighlighted: (index: number) => void;
  setOptions: (options: RelogCandidate[]) => void;
  syncFromTextarea: () => void;
  handleKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => boolean;
  select: (candidate: RelogCandidate) => void;
  close: () => void;
}

interface Options {
  getTextarea: () => HTMLTextAreaElement | null;
  setText: (text: string, caret?: number) => void;
  onSelect: (
    candidate: RelogCandidate,
    value: string,
    token: SlashToken
  ) => { value: string; caret: number } | null;
  enabled: boolean;
}

const EMPTY_OPTIONS: RelogCandidate[] = [];

export function useSlashPicker({
  getTextarea,
  setText,
  onSelect,
  enabled,
}: Options): SlashPickerApi {
  const [token, setToken] = useState<SlashToken | null>(null);
  const [highlighted, setHighlighted] = useState(0);
  const dismissedAt = useRef<number | null>(null);
  const optionsRef = useRef<RelogCandidate[]>(EMPTY_OPTIONS);

  const isOpen = enabled && token !== null;

  const setOptions = useCallback(
    (options: RelogCandidate[]) => {
      if (optionsRef.current === options) return;
      optionsRef.current = options;
      if (highlighted >= options.length) setHighlighted(0);
    },
    [highlighted]
  );

  const syncFromTextarea = useCallback(() => {
    if (!enabled) {
      setToken(null);
      return;
    }
    const el = getTextarea();
    if (!el) return;
    const next = parseSlashToken(el.value, el.selectionStart ?? 0);
    if (next === null || next.start !== dismissedAt.current) {
      dismissedAt.current = null;
    } else {
      setToken(null);
      return;
    }
    setToken((current) => {
      if (current?.start === next?.start && current?.query === next?.query) {
        return current;
      }
      if (current?.query !== next?.query) setHighlighted(0);
      return next;
    });
  }, [enabled, getTextarea]);

  const close = useCallback(() => setToken(null), []);

  const select = useCallback(
    (candidate: RelogCandidate) => {
      const el = getTextarea();
      if (el && token) {
        const next = onSelect(candidate, el.value, token);
        if (next) setText(next.value, next.caret);
      }
      setToken(null);
      dismissedAt.current = null;
      setHighlighted(0);
    },
    [getTextarea, onSelect, setText, token]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!(isOpen && token)) return false;
      const options = optionsRef.current;

      if (event.key === 'Escape') {
        event.preventDefault();
        dismissedAt.current = token.start;
        setToken(null);
        return true;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (options.length === 0) return true;
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        setHighlighted((current) =>
          Math.min(Math.max(current + delta, 0), options.length - 1)
        );
        return true;
      }
      if (event.key === 'Tab' && options.length === 0) return false;
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const candidate = options[highlighted];
        if (candidate) select(candidate);
        return true;
      }
      return false;
    },
    [highlighted, isOpen, select, token]
  );

  return {
    isOpen,
    query: token?.query ?? '',
    highlighted,
    setHighlighted,
    setOptions,
    syncFromTextarea,
    handleKeyDown,
    select,
    close,
  };
}
