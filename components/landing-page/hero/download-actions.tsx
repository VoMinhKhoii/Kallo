'use client';

import { cn } from '@/lib/core/ui/cn';
import { AppStoreBadge } from './app-store-badge';
import { WaitlistPill } from './waitlist-pill';
import { WebSignUpLink } from './web-sign-up-link';

const PAINTING_WASH =
  'relative before:pointer-events-none before:absolute before:-inset-x-20 before:-inset-y-8 before:-z-10 before:bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--kallo-surface)_32%,transparent),color-mix(in_srgb,var(--kallo-surface)_29%,transparent)_40%,color-mix(in_srgb,var(--kallo-surface)_14%,transparent)_70%,transparent)] dark:before:hidden';

export function DownloadActions({
  placement,
}: {
  placement: 'hero' | 'close';
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div
        data-store-actions
        className={cn(
          'flex flex-wrap items-center justify-center gap-3 sm:gap-x-6',
          placement === 'hero' && 'isolate'
        )}
      >
        <AppStoreBadge placement={placement} className="h-11 sm:h-13" />
        <WebSignUpLink
          className={placement === 'hero' ? PAINTING_WASH : undefined}
        />
      </div>
      <WaitlistPill source={placement === 'hero' ? 'hero' : 'cta'} />
    </div>
  );
}
