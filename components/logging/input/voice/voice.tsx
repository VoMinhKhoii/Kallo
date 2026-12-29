'use client';

import { Loader2, Mic, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type RefObject, useCallback, useRef, useState } from 'react';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { Button } from '@/components/ui/button';
import { useEntitlements } from '@/hooks/billing/use-entitlements';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import { MEAL_TEXT_MAX_LENGTH } from '@/lib/core/validation/meal';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { RecordingTimer } from './recording-timer';
import { TranscriptEditor } from './transcript-editor';
import { useVoiceSession } from './use-voice-session';

interface VoiceProps {
  userId: string;
  selectedDate?: string;
  currentText: string;
  onInsert: (text: string) => boolean;
}

export function Voice(props: VoiceProps) {
  const t = useTranslations('logging.voice');
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useResetOnReveal(close);
  return (
    <>
      <button
        type="button"
        ref={button}
        onClick={() => {
          track('voice_meal', { stage: 'opened' });
          setOpen(true);
        }}
        aria-label={t('open')}
        className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-kallo-border/40 text-kallo-text-muted transition-colors hover:bg-kallo-hover hover:text-kallo-text active:scale-95"
      >
        <Mic className="size-icon-primary" />
      </button>
      {open && <VoiceDialog {...props} button={button} close={close} />}
    </>
  );
}

function VoiceDialog({
  userId,
  selectedDate,
  currentText,
  onInsert,
  close,
  button,
}: VoiceProps & {
  close: () => void;
  button: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations('logging.voice');
  const [source] = useState({ selectedDate, currentText });
  const changed =
    source.selectedDate !== selectedDate || source.currentText !== currentText;
  const voice = useVoiceSession(userId, close, changed);
  const { phase, cancel, draft, share } = voice;
  const length = [currentText.trim(), draft.trim()]
    .filter(Boolean)
    .join(' ').length;
  const over = length > MEAL_TEXT_MAX_LENGTH;
  const insert = () => {
    if (!over && draft.trim() && onInsert(draft.trim())) voice.used();
  };
  const { checking, problem } = voice;
  const billing = useEntitlements(problem === 'paid' ? userId : null);
  const offerPlans =
    problem === 'paid' &&
    billing.isSuccess &&
    billing.data.purchasesEnabled === true;
  const pending =
    phase === 'waiting' || phase === 'preparing' || phase === 'sending';
  const retry = phase === 'ready' || phase === 'review';
  return (
    <ResponsiveModal
      open
      returnFocusRef={button}
      onOpenChange={(next) => {
        if (!next) cancel();
      }}
      title={phase === 'review' ? t('review') : t('title')}
      bodyClassName="space-y-4 px-5 pb-5 text-sm leading-relaxed text-kallo-text-soft"
    >
      {checking && (
        <p role="status" className="flex justify-center py-4">
          <Loader2
            className="size-icon-action animate-spin"
            aria-label={t('checking')}
          />
        </p>
      )}
      {problem && <p role="alert">{t(`error.${problem}`)}</p>}
      {phase === 'intro' && !checking && !problem && (
        <>
          <p className="text-base text-kallo-text">{t('intro')}</p>
          <p>{t('disclosure')}</p>
        </>
      )}
      {pending && (
        <p
          className="flex items-center justify-center gap-2 py-5"
          role="status"
        >
          <Loader2 className="size-icon-action animate-spin" />
          {t(phase === 'sending' && share ? 'sendingShared' : phase)}
        </p>
      )}
      {phase === 'recording' && <RecordingTimer started={voice.started} />}
      {phase === 'ready' && (
        <>
          <p className="font-medium text-kallo-text">{t('ready')}</p>
          <p>{t('disclosure')}</p>
          {voice.canShare && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-kallo-border p-3">
              <input
                type="checkbox"
                checked={share}
                onChange={(event) => voice.setShare(event.target.checked)}
                className="mt-1 size-4 shrink-0 accent-kallo-accent"
              />
              <span>
                <span className="block font-medium text-kallo-text">
                  {t('share')}
                </span>
                <span className="mt-1 block text-kallo-text-muted">
                  {t('shareHint')}
                </span>
              </span>
            </label>
          )}
        </>
      )}
      {(phase === 'review' || (phase === 'changed' && draft)) && (
        <TranscriptEditor voice={voice} over={over} />
      )}
      <div className="flex flex-wrap items-center justify-end gap-2 pb-1">
        <Button
          type="button"
          variant="ghost"
          onClick={retry ? voice.record : cancel}
        >
          {t(
            retry
              ? 'retry'
              : phase === 'sending' || phase === 'changed'
                ? 'close'
                : 'cancel'
          )}
        </Button>
        {offerPlans && (
          <Button type="button" variant="ink" onClick={voice.upgrade}>
            {t('plans')}
          </Button>
        )}
        {phase === 'intro' && !checking && !problem && (
          <Button type="button" variant="ink" onClick={voice.record}>
            <Mic />
            {t('start')}
          </Button>
        )}
        {phase === 'recording' && (
          <Button
            type="button"
            variant="ink"
            onClick={() => voice.stop.current?.()}
          >
            <Square />
            {t('stop')}
          </Button>
        )}
        {phase === 'ready' && (
          <Button type="button" variant="ink" onClick={voice.transcribe}>
            {t('send')}
          </Button>
        )}
        {phase === 'review' && (
          <Button
            type="button"
            variant="ink"
            disabled={over || !draft.trim()}
            onClick={insert}
          >
            {t('use')}
          </Button>
        )}
      </div>
    </ResponsiveModal>
  );
}
