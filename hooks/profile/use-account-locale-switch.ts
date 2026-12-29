'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { toast } from 'sonner';
import { useLocaleSwitch } from '@/hooks/profile/use-locale-switch';
import type { Locale } from '@/i18n/config';
import { saveOnboardingScreen } from '@/lib/domain/onboarding/actions';

export function useAccountLocaleSwitch() {
  const t = useTranslations('settings');
  const locale = useLocale();
  const switchLocale = useLocaleSwitch();
  const saving = useRef(false);

  return async (next: Locale, show?: () => void) => {
    if (next === locale || saving.current) return;
    saving.current = true;
    try {
      await saveOnboardingScreen(
        1,
        { preferredLocale: next },
        { advance: false }
      );
    } catch {
      toast.error(t('profilePanel.saveError'));
      return;
    } finally {
      saving.current = false;
    }
    show?.();
    switchLocale(next);
  };
}
