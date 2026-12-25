'use client';

import { useLayoutEffect, useRef } from 'react';

export function useResetOnReveal(reset: () => void) {
  const latestReset = useRef(reset);
  useLayoutEffect(() => {
    latestReset.current = reset;
  });

  const hasMounted = useRef(false);
  useLayoutEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    latestReset.current();
  }, []);
}
