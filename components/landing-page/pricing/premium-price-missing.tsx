'use client';

import { useTranslations } from 'next-intl';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';

export function PremiumPriceMissing({
  failed,
  retrying,
  onRetry,
}: {
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations('landing.pricing');
  const tPaywall = useTranslations('billing.paywall');

  return (
    <div className={failed ? 'mt-8 pb-2' : 'mt-8 pb-8'}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
        <p
          className="font-bold font-sans-display text-4xl text-kallo-text tabular-nums"
          data-testid="pricing-premium-price"
        >
          —
        </p>
        <span className="font-sans-display text-kallo-text-soft text-sm">
          {t('perMonth')}
        </span>
      </div>
      {failed ? (
        <InlineRetry
          className="mt-4"
          message={tPaywall('pricesFailed')}
          isRetrying={retrying}
          onRetry={onRetry}
        />
      ) : (
        <p
          role="status"
          className="mt-4 font-sans-display text-kallo-text-soft text-sm leading-relaxed"
        >
          {tPaywall('checkingPlan')}
        </p>
      )}
    </div>
  );
}
