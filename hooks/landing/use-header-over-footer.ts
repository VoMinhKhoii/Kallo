'use client';

import { type RefObject, useEffect, useState } from 'react';

export function useHeaderOverFooter(
  headerRef: RefObject<HTMLElement | null>
): boolean {
  const [overFooter, setOverFooter] = useState(false);

  useEffect(() => {
    const footer = document.querySelector('footer');
    if (!footer) return;

    const update = () => {
      const headerBottom = headerRef.current?.getBoundingClientRect().bottom;
      if (headerBottom === undefined) return;
      setOverFooter(footer.getBoundingClientRect().top < headerBottom);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [headerRef]);

  return overFooter;
}
