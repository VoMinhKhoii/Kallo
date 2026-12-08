'use client';

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  loadTurnstile,
  TURNSTILE_ACTION,
  type TurnstileApi,
} from '@/lib/infra/security/turnstile-script';

export const TURNSTILE_ANSWER_DEADLINE_MS = 30_000;

export interface TurnstileState {
  containerRef: RefObject<HTMLDivElement | null>;
  token: string | null;
  required: boolean;
  failed: boolean;
  interactive: boolean;
  reset: () => void;
}

export function useTurnstile(
  siteKey: string | null,
  language: string
): TurnstileState {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<TurnstileApi | null>(null);
  const widgetRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    loadTurnstile()
      .then((api) => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        apiRef.current = api;
        widgetRef.current = api.render(container, {
          sitekey: siteKey,
          action: TURNSTILE_ACTION,
          appearance: 'interaction-only',
          size: 'flexible',
          language,
          callback: (value) => {
            setFailed(false);
            setToken(value);
          },
          'expired-callback': () => setToken(null),
          'error-callback': () => {
            setToken(null);
            setFailed(true);
          },
          'before-interactive-callback': () => setInteractive(true),
          'after-interactive-callback': () => setInteractive(false),
        });
      })
      .catch((error) => {
        console.error('[turnstile] widget failed to load', error);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (widgetRef.current) apiRef.current?.remove(widgetRef.current);
      widgetRef.current = null;
    };
  }, [siteKey, language]);

  const waiting = siteKey !== null && !token && !failed && !interactive;
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => setFailed(true), TURNSTILE_ANSWER_DEADLINE_MS);
    return () => clearTimeout(id);
  }, [waiting]);

  const reset = useCallback(() => {
    setToken(null);
    if (widgetRef.current) apiRef.current?.reset(widgetRef.current);
  }, []);

  return {
    containerRef,
    token,
    required: siteKey !== null,
    failed,
    interactive,
    reset,
  };
}
