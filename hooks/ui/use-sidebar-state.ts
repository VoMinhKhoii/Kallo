'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  parseSidebarExpandMode,
  parseSidebarState,
  readSidebarCookie,
  SIDEBAR_EXPAND_MODE_COOKIE,
  SIDEBAR_STATE_COOKIE,
  writeSidebarCookie,
} from '@/lib/sidebar/cookies';
import {
  acceptsSidebarEvent,
  type SidebarEnv,
  type SidebarEvent,
  sidebarTransition,
} from '@/lib/sidebar/state-machine';
import type {
  SidebarExpandMode,
  SidebarRestingState,
  SidebarState,
} from '@/lib/sidebar/types';

export type {
  SidebarExpandMode,
  SidebarRestingState,
  SidebarState,
} from '@/lib/sidebar/types';

export interface UseSidebarStateOptions {
  initialState?: SidebarRestingState;
  initialExpandMode?: SidebarExpandMode;
}

export interface UseSidebarStateResult {
  state: SidebarState;
  pinnedCollapsed: boolean;
  peeking: boolean;
  effectiveCollapsed: boolean;
  hydrated: boolean;
  expandMode: SidebarExpandMode;
  setExpandMode: (next: SidebarExpandMode) => void;
  togglePinned: () => void;
  setPinnedCollapsed: (next: boolean) => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onFocusEnter: () => void;
  onFocusLeave: () => void;
}

function prefersFinePointer(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: fine)').matches;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useSidebarState(
  options: UseSidebarStateOptions = {}
): UseSidebarStateResult {
  const { initialState = 'open', initialExpandMode = 'click' } = options;

  const [state, setState] = useState<SidebarState>(
    () =>
      parseSidebarState(readSidebarCookie(SIDEBAR_STATE_COOKIE)) ?? initialState
  );
  const [expandMode, setExpandModeState] = useState<SidebarExpandMode>(
    () =>
      parseSidebarExpandMode(readSidebarCookie(SIDEBAR_EXPAND_MODE_COOKIE)) ??
      initialExpandMode
  );
  const [hydrated, setHydrated] = useState(false);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const clearPeekTimer = useCallback(() => {
    if (peekTimerRef.current) {
      clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  }, []);

  const dispatch = useCallback(
    (event: SidebarEvent) => {
      const env: SidebarEnv = {
        expandMode,
        finePointer: prefersFinePointer(),
        reducedMotion: prefersReducedMotion(),
      };
      if (!acceptsSidebarEvent(event, env)) return;
      clearPeekTimer();
      setState((prev) => {
        const { next, persist, defer } = sidebarTransition(prev, event, env);
        if (persist) writeSidebarCookie(SIDEBAR_STATE_COOKIE, next);
        if (defer) {
          peekTimerRef.current = setTimeout(() => {
            setState((s) => (s === defer.from ? defer.to : s));
          }, defer.delayMs);
        }
        return next;
      });
    },
    [expandMode, clearPeekTimer]
  );

  const togglePinned = useCallback(
    () => dispatch({ type: 'togglePin' }),
    [dispatch]
  );
  const setPinnedCollapsed = useCallback(
    (next: boolean) => dispatch({ type: 'setPinned', collapsed: next }),
    [dispatch]
  );
  const setExpandMode = useCallback(
    (next: SidebarExpandMode) => {
      setExpandModeState(next);
      writeSidebarCookie(SIDEBAR_EXPAND_MODE_COOKIE, next);
      dispatch({ type: 'setExpandMode', mode: next });
    },
    [dispatch]
  );
  const onPointerEnter = useCallback(
    () => dispatch({ type: 'pointerEnter' }),
    [dispatch]
  );
  const onPointerLeave = useCallback(
    () => dispatch({ type: 'pointerLeave' }),
    [dispatch]
  );
  const onFocusEnter = useCallback(
    () => dispatch({ type: 'focusEnter' }),
    [dispatch]
  );
  const onFocusLeave = useCallback(
    () => dispatch({ type: 'focusLeave' }),
    [dispatch]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'b' && e.key !== 'B') return;
      if (!(e.metaKey || e.ctrlKey)) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      togglePinned();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePinned]);

  useEffect(() => () => clearPeekTimer(), [clearPeekTimer]);

  const peeking = state === 'peeked';
  const pinnedCollapsed = state !== 'open';
  const effectiveCollapsed = state === 'closed';

  return {
    state,
    pinnedCollapsed,
    peeking,
    effectiveCollapsed,
    hydrated,
    expandMode,
    setExpandMode,
    togglePinned,
    setPinnedCollapsed,
    onPointerEnter,
    onPointerLeave,
    onFocusEnter,
    onFocusLeave,
  };
}
