'use client';

import { useTranslations } from 'next-intl';

export function AiConsentRefusedNote({ onReview }: { onReview: () => void }) {
  const t = useTranslations('common.aiConsent');

  return (
    <div className="mb-3 flex flex-col items-start gap-1 font-sans-display text-[13px] leading-5">
      <p role="alert" className="text-kallo-error">
        {t('refusedNote')}
      </p>
      <button
        type="button"
        onClick={onReview}
        className="relative text-kallo-text underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 hover:text-kallo-text-muted"
      >
        {t('review')}
      </button>
    </div>
  );
}
