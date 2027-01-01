import { Check, Info, Loader2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';
import { ComposerRoundButton } from '@/components/logging/input/composer/composer-round-button';
import { Button } from '@/components/ui/button';
import { useEntitlements } from '@/hooks/billing/use-entitlements';
import { cn } from '@/lib/core/ui/cn';
import { isComposingKey } from '@/lib/core/ui/input-composition';
import { RecordingTimer } from './recording-timer';
import { TranscriptEditor } from './transcript-editor';
import { useVoiceSession } from './use-voice-session';
import { Waveform } from './waveform';

type Session = ReturnType<typeof useVoiceSession>;

function RecordingDetails({ voice }: { voice: Session }) {
  const t = useTranslations('logging.voice');
  return (
    <div className="max-h-[min(42dvh,16rem)] space-y-3 overflow-y-auto overscroll-contain px-5 pt-4 pb-2 text-sm desk:text-base text-kallo-text-muted">
      <p>{t('disclosure')}</p>
      {voice.canShare && (
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={voice.share}
            onChange={(event) => voice.setShare(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-kallo-btn"
          />
          <span>
            <span className="block font-medium text-kallo-text">
              {t('share')}
            </span>
            <span className="mt-1 block">{t('shareHint')}</span>
          </span>
        </label>
      )}
    </div>
  );
}

function Status({ voice }: { voice: Session }) {
  const t = useTranslations('logging.voice');
  const { phase, problem, share } = voice;
  if (problem)
    return (
      <span className="flex-1 px-1" role="alert">
        {t(`error.${problem}`)}
      </span>
    );
  if (phase === 'recording')
    return (
      <>
        <Waveform stream={voice.stream} />
        <RecordingTimer started={voice.started} />
      </>
    );
  if (phase === 'ready')
    return (
      <span className="flex-1 px-1" role="status">
        {t('ready')}
      </span>
    );
  if (phase === 'review' || phase === 'changed' || phase === 'failed')
    return null;
  if (phase === 'asking')
    return (
      <span className="flex-1 px-1 text-kallo-text-muted">{t('open')}</span>
    );
  const label = phase === 'sending' && share ? 'sendingShared' : phase;
  return (
    <span
      className="flex flex-1 items-center gap-2 py-1 pr-3 text-kallo-text-muted"
      role="status"
    >
      <Loader2
        aria-hidden
        className="size-icon-inline shrink-0 motion-safe:animate-spin"
      />
      {t(label)}
    </span>
  );
}

export function VoiceBar({
  userId,
  changed,
  previous,
  close,
  insert,
}: {
  userId: string;
  changed: boolean;
  previous: string;
  close: () => void;
  insert: (text: string, edited: boolean) => boolean;
}) {
  const t = useTranslations('logging.voice');
  const voice = useVoiceSession(userId, close, changed, insert);
  const { phase, cancel, problem, share } = voice;
  const bar = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [details, setDetails] = useState(false);
  const billing = useEntitlements(problem === 'paid' ? userId : null);
  const canSend = phase === 'recording' || phase === 'ready';
  const disclose = canSend && details;
  useLayoutEffect(() => {
    button.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (phase === 'asking' || disclose) return;
    if (document.activeElement === document.body)
      bar.current?.focus({ preventScroll: true });
  }, [phase, disclose]);
  return (
    <div
      ref={bar}
      tabIndex={-1}
      role="group"
      aria-label={t('open')}
      className="rounded-[inherit] text-kallo-text text-sm desk:text-base focus-visible:outline-2 focus-visible:outline-kallo-text"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !isComposingKey(e.nativeEvent)) {
          e.stopPropagation();
          if (disclose) setDetails(false);
          else cancel();
        }
      }}
    >
      {disclose && <RecordingDetails voice={voice} />}
      {canSend && !details && share && (
        <p className="pt-3 px-5 text-kallo-text-muted" role="status">
          {t('sharing')}
        </p>
      )}
      {(phase === 'review' || (phase === 'changed' && voice.draft)) && (
        <TranscriptEditor voice={voice} previous={previous} />
      )}
      <div className="flex min-h-13 items-center gap-1 p-1">
        <ComposerRoundButton
          ref={button}
          onClick={cancel}
          aria-label={t(
            phase === 'sending' || phase === 'changed' ? 'close' : 'cancel'
          )}
        >
          <X aria-hidden className="size-icon-primary" />
        </ComposerRoundButton>
        <Status voice={voice} />
        {problem === 'paid' &&
          billing.isSuccess &&
          billing.data.purchasesEnabled === true && (
            <Button
              type="button"
              variant="ink"
              className="mr-1 whitespace-normal rounded-full"
              onClick={voice.upgrade}
            >
              {t('plans')}
            </Button>
          )}
        {canSend && (
          <div className="flex shrink-0">
            <ComposerRoundButton
              className={cn(
                'bg-transparent text-kallo-text-muted',
                details && 'bg-kallo-hover text-kallo-text'
              )}
              aria-expanded={details}
              aria-label={t('info')}
              title={t('info')}
              onClick={() => setDetails(!details)}
            >
              <Info aria-hidden className="size-icon-inline" />
            </ComposerRoundButton>
            <ComposerRoundButton
              className="bg-kallo-btn text-kallo-btn-ink enabled:hover:bg-kallo-btn-hover"
              aria-label={t('send')}
              title={t('send')}
              onClick={voice.transcribe}
            >
              <Check aria-hidden className="size-icon-primary" />
            </ComposerRoundButton>
          </div>
        )}
      </div>
    </div>
  );
}
