import type { ReactNode } from 'react';
import { KalloWordmark } from '@/components/brand/kallo-wordmark';
import { Link } from '@/i18n/navigation';

export function InvitationFrame({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center bg-kallo-surface px-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-center font-sans-display text-kallo-text">
      <Link href="/" className="inline-flex min-h-11 items-center">
        <KalloWordmark className="h-6 w-auto" />
      </Link>
      <div className="flex w-full max-w-xs flex-1 flex-col items-center justify-center pb-16">
        {children}
      </div>
    </main>
  );
}

export function InvitationTitle({
  above,
  name,
  below,
}: {
  above?: string;
  name: string;
  below?: string;
}) {
  return (
    <h1 className="w-full space-y-2">
      {above && (
        <span className="block text-base text-kallo-text-muted">{above} </span>
      )}
      <span className="block text-balance font-serif text-h2 [overflow-wrap:anywhere]">
        {name}{' '}
      </span>
      {below && (
        <span className="block text-base text-kallo-text-muted">{below}</span>
      )}
    </h1>
  );
}
