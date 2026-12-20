'use client';

import { useTranslations } from 'next-intl';
import { AppStoreButton } from '../hero/app-store-button';
import { WaitlistPill } from '../hero/waitlist-pill';
import { WebSignUpLink } from '../hero/web-sign-up-link';
import { SectionTitle } from '../section-text/section-title';

export function DownloadClose() {
  const t = useTranslations('landing.showcase.close');
  const download = useTranslations('landing.download');

  return (
    <section
      aria-labelledby="landing-close"
      className="px-6 py-24 text-center sm:px-12 md:py-44 lg:px-20"
    >
      <SectionTitle id="landing-close" lead={t('line')} rest={t('sub')} />
      <div className="mt-10 flex flex-col items-center gap-3">
        <AppStoreButton placement="close" />
        <WebSignUpLink />
      </div>
      <div
        id="android-waitlist"
        className="mx-auto mt-16 max-w-2xl border-kallo-border border-t pt-12"
      >
        <h3 className="font-serif text-2xl text-kallo-text leading-tight tracking-[-0.02em] sm:text-3xl">
          {download('androidTitle')}
        </h3>
        <p className="mx-auto mt-3 max-w-lg text-pretty font-sans-display text-base text-kallo-text-soft">
          {download('androidBody')}
        </p>
        <div className="mt-8">
          <WaitlistPill source="cta" />
        </div>
      </div>
    </section>
  );
}
