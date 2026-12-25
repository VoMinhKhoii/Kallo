'use client';

import { useLocale } from 'next-intl';
import type { Locale } from '@/i18n/config';
import { usePathname, useRouter } from '@/i18n/navigation';
import { localeSwitchPath } from '@/lib/seo/locale-switch';

export function useLocaleSwitch() {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();

  return (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    router.replace(
      `${localeSwitchPath(pathname, nextLocale)}${window.location.search}`,
      {
        locale: nextLocale,
      }
    );
  };
}
