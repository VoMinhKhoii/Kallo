'use client';

import { type RefObject, useLayoutEffect, useRef } from 'react';

export function useTopOnChange(
  ref: RefObject<HTMLElement | null>,
  key: string | undefined
) {
  const seen = useRef(key);
  useLayoutEffect(() => {
    if (key === undefined || key === seen.current) return;
    seen.current = key;
    if (ref.current) ref.current.scrollTop = 0;
  }, [ref, key]);
}
