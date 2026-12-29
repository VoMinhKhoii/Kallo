'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useAiConsent } from '@/components/privacy/ai-consent-provider';
import { useRouter } from '@/i18n/navigation';
import { pricingHref } from '@/lib/domain/billing/pricing/pricing-href';
import {
  submitVoice,
  voiceEligibility,
  VoiceError,
  type VoiceProblem,
} from '@/lib/domain/privacy/voice-client';
import { track } from '@/lib/infra/telemetry/analytics/track';
import { startRecording } from './recording';

type Phase =
  | 'intro'
  | 'asking'
  | 'waiting'
  | 'recording'
  | 'preparing'
  | 'ready'
  | 'sending'
  | 'review'
  | 'paid'
  | 'changed';

function problemFor(error: unknown, fallback: VoiceProblem) {
  if (error instanceof VoiceError) return error.problem;
  if (error instanceof DOMException && error.name === 'NotAllowedError')
    return 'permission';
  return fallback;
}

export function useVoiceSession(
  userId: string,
  close: () => void,
  changed: boolean
) {
  const t = useTranslations('logging.voice');
  const access = useQuery({
    queryKey: ['voice-access', userId],
    queryFn: async ({ signal }) => {
      try {
        return await voiceEligibility(userId, signal);
      } catch (error) {
        if (!signal.aborted) {
          track('voice_meal', {
            stage: 'failed',
            reason: problemFor(error, 'network'),
          });
        }
        throw error;
      }
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { gate } = useAiConsent();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('intro');
  const canShare = access.data?.canShare ?? false;
  const [share, setShare] = useState(false);
  const [shared, setShared] = useState(false);
  const [draft, setDraft] = useState('');
  const [started, setStarted] = useState(0);
  const original = useRef('');
  const session = useRef<AbortController | null>(null);
  const audio = useRef('');
  const stop = useRef<(() => void) | null>(null);
  const busy = useRef(false);

  const clear = useCallback(() => {
    session.current?.abort();
    session.current = null;
    stop.current = null;
    audio.current = '';
    original.current = '';
    busy.current = false;
  }, []);

  const reset = useCallback(() => {
    clear();
    close();
  }, [clear, close]);

  const cancel = useCallback(() => {
    if (!access.isError && phase !== 'paid')
      track('voice_meal', { stage: 'cancelled' });
    reset();
  }, [access.isError, phase, reset]);

  useLayoutEffect(() => clear, [clear]);

  useLayoutEffect(() => {
    if (!changed) return;
    clear();
    setPhase('changed');
  }, [changed, clear]);

  useLayoutEffect(() => {
    const hide = () => {
      if (
        document.hidden &&
        (phase === 'intro' || phase === 'waiting' || phase === 'recording')
      )
        cancel();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', cancel);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', cancel);
    };
  }, [cancel, phase]);

  function fail(error: unknown, fallback: VoiceProblem) {
    const reason = problemFor(error, fallback);
    track('voice_meal', { stage: 'failed', reason });
    console.error('[voice]', reason);
    if (reason === 'paid') {
      clear();
      setPhase('paid');
      return;
    }
    reset();
    toast.error(t(`error.${reason}`));
    if (reason === 'consent') void gate.onRequired();
  }

  async function record() {
    if (!access.data || busy.current) return;
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    busy.current = true;
    setShare(false);
    setShared(false);
    setDraft('');
    original.current = audio.current = '';
    setPhase('asking');
    try {
      if (!(await gate.ensure()) || document.hidden) {
        if (!signal.aborted) cancel();
        return;
      }
      if (signal.aborted) return;
      setPhase('waiting');
      const finish = await startRecording(signal, async (result) => {
        stop.current = null;
        setPhase('preparing');
        try {
          const pcm = await result;
          if (signal.aborted) return;
          audio.current = pcm;
          busy.current = false;
          track('voice_meal', { stage: 'captured' });
          setPhase('ready');
        } catch (error) {
          if (!signal.aborted) fail(error, 'recording');
        }
      });
      if (signal.aborted) return;
      stop.current = finish;
      setStarted(Date.now());
      track('voice_meal', { stage: 'recording' });
      setPhase('recording');
    } catch (error) {
      if (!signal.aborted) fail(error, 'recording');
    }
  }

  async function transcribe() {
    const signal = session.current?.signal;
    if (!signal || busy.current || !audio.current || !access.data) return;
    busy.current = true;
    setPhase('sending');
    const start = Date.now();
    track('voice_meal', { stage: 'submitted' });
    try {
      const pcm = audio.current;
      audio.current = '';
      const result = await submitVoice(
        userId,
        pcm,
        share && canShare,
        access.data.reviewEpoch,
        signal
      );
      if (signal.aborted) return;
      busy.current = false;
      track('voice_meal', {
        stage: 'received',
        elapsed_ms: Date.now() - start,
      });
      original.current = result.text;
      setDraft(result.text);
      setShared(result.shared);
      setPhase('review');
    } catch (error) {
      if (!signal.aborted) fail(error, 'network');
    }
  }

  function used() {
    track('voice_meal', {
      stage: 'used',
      edited: draft.trim() !== original.current,
    });
    reset();
  }

  return {
    phase,
    cancel,
    record,
    stop,
    transcribe,
    used,
    checking: phase === 'asking' || (phase !== 'changed' && access.isPending),
    problem:
      phase === 'changed' || phase === 'paid'
        ? phase
        : access.isError
          ? problemFor(access.error, 'network')
          : null,
    upgrade: () => {
      reset();
      const { pathname, search } = window.location;
      router.push(pricingHref(pathname + search));
    },
    draft,
    setDraft,
    canShare,
    share,
    setShare,
    shared,
    started,
  };
}
