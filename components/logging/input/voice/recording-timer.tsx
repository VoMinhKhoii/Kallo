import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { VOICE_SECONDS } from '@/lib/api/contracts/meals';

export function RecordingTimer({ started }: { started: number }) {
  const t = useTranslations('logging.voice');
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(
        Math.min(VOICE_SECONDS, Math.floor((Date.now() - started) / 1000))
      );
    }, 250);
    return () => clearInterval(timer);
  }, [started]);
  return (
    <span className="flex shrink-0 items-center gap-1.5 px-1 text-sm desk:text-base text-kallo-text tabular-nums">
      <span className="size-2 rounded-full bg-kallo-danger" />
      <span role="status" className="sr-only">
        {t('recording')}
      </span>
      <span
        role="timer"
        aria-label={t('left', { seconds: VOICE_SECONDS - seconds })}
      >
        0:{String(seconds).padStart(2, '0')}
      </span>
    </span>
  );
}
