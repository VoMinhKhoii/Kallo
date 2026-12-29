'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { VOICE_SECONDS } from '@/lib/api/contracts/meals';

export function RecordingTimer({ started }: { started: number }) {
  const t = useTranslations('logging.voice');
  const [seconds, setSeconds] = useState(VOICE_SECONDS);
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(
        Math.max(0, VOICE_SECONDS - Math.floor((Date.now() - started) / 1000))
      );
    }, 250);
    return () => clearInterval(timer);
  }, [started]);
  return (
    <div className="flex items-center justify-center gap-2 py-5">
      <span className="size-2.5 rounded-full bg-kallo-error motion-safe:animate-pulse" />
      <span role="status">{t('recording')}</span>
      <span className="tabular-nums text-kallo-text-muted">
        {t('left', { seconds })}
      </span>
    </div>
  );
}
