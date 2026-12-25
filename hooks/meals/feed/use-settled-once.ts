'use client';

import { useRef } from 'react';

export function useSettledOnce(pending: boolean): boolean {
  const settled = useRef(false);
  const wasSettled = settled.current;
  if (!pending) settled.current = true;
  return wasSettled;
}
