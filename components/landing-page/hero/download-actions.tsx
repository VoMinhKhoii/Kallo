'use client';

import { AppStoreBadge } from './app-store-badge';
import { WaitlistPill } from './waitlist-pill';
import { WebSignUpLink } from './web-sign-up-link';

export function DownloadActions({
  placement,
}: {
  placement: 'hero' | 'close';
}) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div
        data-store-actions
        className="flex flex-wrap items-center justify-center gap-3 sm:gap-x-6"
      >
        <AppStoreBadge placement={placement} className="h-11 sm:h-13" />
        <WebSignUpLink />
      </div>
      <WaitlistPill source={placement === 'hero' ? 'hero' : 'cta'} />
    </div>
  );
}
