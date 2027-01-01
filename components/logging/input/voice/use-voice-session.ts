'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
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
  | 'checking'
  | 'asking'
  | 'waiting'
  | 'recording'
  | 'preparing'
  | 'ready'
  | 'sending'
  | 'review'
  | 'failed'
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
  changed: boolean,
  insert: (text: string, edited: boolean) => boolean
) {
  const t = useTranslations('logging.voice');
  const { gate } = useAiConsent();
  const { openPaywall } = usePremiumGuard();
  const router = useRouter();
  const access = useQuery({
    queryKey: ['voice-access', userId],
    queryFn: ({ signal }) => voiceEligibility(userId, signal),
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
  });
  const [phase, setPhase] = useState<Phase>('checking');
  const [failure, setFailure] = useState<VoiceProblem | null>(null);
  const [share, setShare] = useState(false);
  const [draft, setDraft] = useState('');
  const [started, setStarted] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const session = useRef<AbortController | null>(null);
  const audio = useRef('');
  const overflow = useRef('');
  const stop = useRef<(() => void) | null>(null);
  const confirmed = useRef<boolean | null>(null);
  const deliver = useRef(insert);
  useLayoutEffect(() => {
    deliver.current = insert;
  }, [insert]);

  const clear = useCallback(() => {
    session.current?.abort();
    session.current = null;
    stop.current = null;
    audio.current = '';
    overflow.current = '';
  }, []);

  const reset = useCallback(() => {
    clear();
    close();
  }, [clear, close]);

  const cancel = useCallback(() => {
    if (phase !== 'failed') track('voice_meal', { stage: 'cancelled' });
    reset();
  }, [phase, reset]);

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
        (phase === 'checking' || phase === 'waiting' || phase === 'recording')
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
    clear();
    if (reason === 'consent') {
      close();
      void gate.onRequired();
      return;
    }
    if (reason === 'paid' && !access.data) {
      close();
      openPaywall();
      return;
    }
    if (reason !== 'paid') console.error('[voice]', reason);
    setFailure(reason);
    setPhase('failed');
  }

  function insertDraft(text: string) {
    const edited = !!overflow.current && text.trim() !== overflow.current;
    if (!text.trim() || !deliver.current(text.trim(), edited)) return false;
    track('voice_meal', { stage: 'used' });
    if (edited) track('voice_meal', { stage: 'edited' });
    reset();
    return true;
  }

  async function submit(pcm: string, optIn: boolean) {
    const signal = session.current?.signal;
    if (!signal || !access.data || !pcm) return;
    const sharing = optIn && access.data.canShare;
    setPhase('sending');
    const start = Date.now();
    track('voice_meal', { stage: 'submitted' });
    try {
      const result = await submitVoice(
        userId,
        pcm,
        sharing,
        access.data.reviewEpoch,
        signal
      );
      if (signal.aborted) return;
      track('voice_meal', {
        stage: 'received',
        elapsed_ms: Date.now() - start,
      });
      if (sharing) {
        if (result.shared) toast.success(t('shared'));
        else toast.error(t('notShared'));
      }
      if (!insertDraft(result.text)) {
        overflow.current = result.text.trim();
        setDraft(result.text);
        setPhase('review');
      }
    } catch (error) {
      if (!signal.aborted) fail(error, 'network');
    }
  }

  const begin = useEffectEvent(async () => {
    if (changed || phase !== 'checking' || session.current) return;
    if (access.isError) return fail(access.error, 'network');
    if (!access.data) return;
    if (document.hidden) return cancel();
    const controller = new AbortController();
    session.current = controller;
    const { signal } = controller;
    setPhase('asking');
    try {
      if (!(await gate.ensure()) || document.hidden) {
        if (!signal.aborted) cancel();
        return;
      }
      if (signal.aborted) return;
      setPhase('waiting');
      const finish = await startRecording(
        signal,
        async (result) => {
          stop.current = null;
          setStream(null);
          setPhase('preparing');
          try {
            const pcm = await result;
            if (signal.aborted) return;
            track('voice_meal', { stage: 'captured' });
            if (confirmed.current !== null) {
              await submit(pcm, confirmed.current);
            } else {
              audio.current = pcm;
              setPhase('ready');
            }
          } catch (error) {
            if (!signal.aborted) fail(error, 'recording');
          }
        },
        setStream
      );
      if (signal.aborted) return;
      stop.current = finish;
      setStarted(Date.now());
      track('voice_meal', { stage: 'recording' });
      setPhase('recording');
    } catch (error) {
      if (!signal.aborted) fail(error, 'recording');
    }
  });

  useEffect(() => {
    if (access.isFetchedAfterMount && !access.isFetching) void begin();
  }, [access.isFetchedAfterMount, access.isFetching]);

  function transcribe() {
    if (confirmed.current !== null) return;
    if (phase === 'recording' && stop.current) {
      confirmed.current = share;
      stop.current();
    } else if (phase === 'ready' && audio.current) {
      confirmed.current = share;
      const pcm = audio.current;
      audio.current = '';
      void submit(pcm, share);
    }
  }

  return {
    phase,
    cancel,
    transcribe,
    insertDraft,
    problem: phase === 'changed' ? ('changed' as const) : failure,
    upgrade: () => {
      reset();
      const { pathname, search } = window.location;
      router.push(pricingHref(pathname + search));
    },
    draft,
    setDraft,
    canShare: access.data?.canShare ?? false,
    share,
    setShare,
    stream,
    started,
  };
}
