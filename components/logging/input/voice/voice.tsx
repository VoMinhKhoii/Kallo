'use client';

import { Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { ComposerRoundButton } from '@/components/logging/input/composer/composer-round-button';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import { autoResize } from '@/lib/domain/logging/meal-input-draft';
import { type InputMode, MODE_FEATURE } from '@/lib/domain/logging/types';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { VoiceBar } from './voice-bar';

interface Origin {
  userId: string;
  mode: InputMode;
  selectedDate?: string;
  currentText: string;
}

interface VoiceProps extends Origin {
  disabled?: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  onInsert: (text: string, edited: boolean) => boolean;
}

export function useVoice({
  userId,
  mode,
  selectedDate,
  currentText,
  disabled,
  textareaRef,
  onInsert,
}: VoiceProps) {
  const t = useTranslations('logging.voice');
  const { locked, voiceLocked, openPaywall } = usePremiumGuard();
  const [source, setSource] = useState<Origin | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const focus = useRef<'field' | 'button' | null>(null);
  const close = useCallback(() => {
    focus.current ??= 'button';
    setSource(null);
  }, []);
  useResetOnReveal(() => setSource(null));
  const allowed = !!userId && mode !== 'manual';
  const shown = allowed || (voiceLocked && locked(MODE_FEATURE.normal));
  const active =
    source && allowed && source.userId === userId && source.mode === mode;
  if (source && !active) setSource(null);

  useLayoutEffect(() => {
    if (source || !focus.current) return;
    const target = focus.current;
    focus.current = null;
    const field = textareaRef.current;
    if (field) autoResize(field);
    if (!document.hidden) {
      (target === 'field' ? field : button.current)?.focus({
        preventScroll: true,
      });
    }
  }, [source, textareaRef]);

  return {
    mic: shown && !disabled && (
      <ComposerRoundButton
        ref={button}
        quiet
        onClick={() => {
          track('voice_meal', { stage: 'opened' });
          if (voiceLocked) {
            track('voice_meal', { stage: 'failed', reason: 'paid' });
            return openPaywall();
          }
          setSource({ userId, mode, selectedDate, currentText });
        }}
        aria-label={t('open')}
        title={t('open')}
      >
        <Mic aria-hidden className="size-icon-primary" />
      </ComposerRoundButton>
    ),
    bar: active && (
      <VoiceBar
        userId={userId}
        previous={source.currentText}
        changed={
          !!disabled ||
          source.selectedDate !== selectedDate ||
          source.currentText !== currentText
        }
        close={close}
        insert={(words, edited) => {
          if (
            textareaRef.current?.value !== source.currentText ||
            !onInsert(words, edited)
          )
            return false;
          focus.current = 'field';
          return true;
        }}
      />
    ),
  };
}
