'use client';

import { Check, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SurfaceIllustration } from '@/components/shared/surface-state/surface-illustration';
import type { SurfaceKind } from '@/lib/brand/illustrations/cast';
import { SYSTEM_CAST } from '@/lib/brand/illustrations/casts/system';

export type PaywallStatusKind =
  | 'active'
  | 'unconfirmed'
  | 'payment_pending'
  | 'activating';

interface PaywallStatusProps {
  kind: PaywallStatusKind;
  checking: boolean;
  onAction: () => void;
}

const COPY: Record<
  PaywallStatusKind,
  { title: string; body: string; cta: string }
> = {
  active: { title: 'successTitle', body: 'successBody', cta: 'successCta' },
  unconfirmed: {
    title: 'unconfirmedTitle',
    body: 'unconfirmedBody',
    cta: 'unconfirmedCta',
  },
  payment_pending: {
    title: 'paymentPendingTitle',
    body: 'paymentPendingBody',
    cta: 'pendingCta',
  },
  activating: {
    title: 'activatingTitle',
    body: 'activatingBody',
    cta: 'pendingCta',
  },
};

const ART: Record<Exclude<PaywallStatusKind, 'active'>, SurfaceKind> = {
  unconfirmed: 'empty',
  payment_pending: 'offline',
  activating: 'error',
};

export function PaywallStatus({
  kind,
  checking,
  onAction,
}: PaywallStatusProps) {
  const t = useTranslations('billing.paywall');
  const copy = COPY[kind];

  return (
    <div
      className="flex flex-col items-center text-center"
      role="status"
      data-testid={`paywall-status-${kind}`}
    >
      {kind === 'active' ? (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-kallo-success/15">
          <Check aria-hidden="true" className="h-6 w-6 text-kallo-success" />
        </span>
      ) : (
        <SurfaceIllustration
          cast={SYSTEM_CAST}
          kind={ART[kind]}
          compact={false}
        />
      )}
      <h2 className="mt-6 text-balance font-normal font-serif text-[24px] text-kallo-text leading-[30px] tracking-[-0.36px]">
        {t(copy.title)}
      </h2>
      <p className="mt-2 max-w-sm text-pretty font-sans-display text-[14px] text-kallo-text leading-relaxed">
        {t(copy.body)}
      </p>
      <button
        type="button"
        onClick={onAction}
        disabled={checking}
        aria-busy={checking}
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-kallo-ink px-5 py-2.5 font-medium text-[14px] text-kallo-surface transition-colors hover:bg-kallo-ink-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kallo-accent disabled:opacity-60"
      >
        {checking && (
          <Loader2 aria-hidden className="size-icon-inline animate-spin" />
        )}
        {t(copy.cta)}
      </button>
    </div>
  );
}
