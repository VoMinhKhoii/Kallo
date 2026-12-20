'use client';

import { useTranslations } from 'next-intl';
import { DownloadActions } from '../hero/download-actions';
import { SectionTitle } from '../section-text/section-title';

export function DownloadClose() {
  const t = useTranslations('landing.showcase.close');

  return (
    <section
      aria-labelledby="landing-close"
      className="px-6 py-24 text-center sm:px-12 md:py-44 lg:px-20"
    >
      <SectionTitle id="landing-close" lead={t('line')} rest={t('sub')} />
      <div id="android-waitlist" className="mt-10">
        <DownloadActions placement="close" />
      </div>
    </section>
  );
}
