'use client';

import { useTranslations } from 'next-intl';
import { type RefObject, useEffect, useRef } from 'react';
import type { OlderPages } from '@/hooks/pagination/use-older-pages';

interface OlderPagesFooterProps {
  older: OlderPages;
  rootRef: RefObject<HTMLElement | null>;
  loadingLabel: string;
  errorLabel: string;
}

export function OlderPagesFooter({
  older,
  rootRef,
  loadingLabel,
  errorLabel,
}: OlderPagesFooterProps) {
  const common = useTranslations('common');
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { status, canAutoLoad, loadOlder, retry } = older;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    const root = rootRef.current;
    if (!canAutoLoad || !sentinel || !root) return;

    const observer = new IntersectionObserver(
      ([sentinelEntry]) => {
        if (sentinelEntry?.isIntersecting) loadOlder();
      },
      { root, rootMargin: '0px 0px 200px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [canAutoLoad, loadOlder, rootRef]);

  return (
    <>
      {status === 'loading' && (
        <p className="py-2 text-center font-sans-display text-[11px] text-kallo-text-muted">
          {loadingLabel}
        </p>
      )}
      <div
        role="status"
        aria-live="polite"
        className="px-4 text-center text-kallo-text-muted text-sm"
      >
        {status === 'failed' && <p className="pt-3">{errorLabel}</p>}
      </div>
      {status === 'failed' && (
        <div className="flex justify-center pb-3">
          <button
            type="button"
            onClick={retry}
            className="min-h-11 cursor-pointer rounded-md px-2 font-medium text-kallo-text text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {common('retry')}
          </button>
        </div>
      )}
      {canAutoLoad && <div ref={sentinelRef} />}
    </>
  );
}
