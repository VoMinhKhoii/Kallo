'use client';

import { Loader2 } from 'lucide-react';

export function InviteActions({
  pending,
  acceptLabel,
  dismissLabel,
  onAccept,
  onDismiss,
}: {
  pending: 'accept' | 'dismiss' | null;
  acceptLabel: string;
  dismissLabel: string;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const busy = pending !== null;
  const spinner = <Loader2 className="size-icon-small animate-spin" />;

  return (
    <div className="mt-1 grid grid-cols-2 gap-3 font-medium text-base desk:text-sm leading-[1.3] tracking-[-0.2px]">
      <button
        type="button"
        onClick={onDismiss}
        disabled={busy}
        aria-busy={pending === 'dismiss'}
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-kallo-border px-3 py-1 transition-colors enabled:hover:bg-kallo-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending === 'dismiss' && spinner}
        {dismissLabel}
      </button>
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        aria-busy={pending === 'accept'}
        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-kallo-text px-3 py-1 text-card transition-colors enabled:hover:bg-kallo-text/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending === 'accept' && spinner}
        {acceptLabel}
      </button>
    </div>
  );
}
