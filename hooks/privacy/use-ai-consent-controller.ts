'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  readAiProcessingConsent,
  setAiProcessingConsent,
} from '@/lib/actions/privacy/ai-consent';
import type { AiConsentState } from '@/lib/api/contracts/onboarding';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import {
  type AiConsentStatus,
  aiConsentStatus,
} from '@/lib/domain/privacy/consent-status';

export type AiConsentKnowledge = AiConsentStatus | 'unknown';

export interface AiConsentNoticeState {
  open: boolean;
  saving: boolean;
  failed: boolean;
  updated: boolean;
}

export interface AiConsentSetting {
  state: 'on' | 'off' | 'unknown';
  revoking: boolean;
  checking: boolean;
  problem: 'stillOn' | 'unknown' | null;
  turnOn: () => void;
  turnOff: () => void;
  recheck: () => void;
}

const CLOSED: AiConsentNoticeState = {
  open: false,
  saving: false,
  failed: false,
  updated: false,
};

function storedStatus(state: AiConsentState): AiConsentStatus {
  const { aiProcessingConsentedAt } = state;
  return aiConsentStatus({
    aiProcessingConsentedAt: aiProcessingConsentedAt
      ? new Date(aiProcessingConsentedAt)
      : null,
  });
}

async function readStoredStatus(): Promise<AiConsentStatus> {
  return storedStatus(await readAiProcessingConsent());
}

async function grantOnServer(): Promise<boolean> {
  try {
    const stored = await setAiProcessingConsent(true);
    return storedStatus(stored) === 'current';
  } catch (error) {
    console.error('Failed to record AI consent:', error);
    try {
      return (await readStoredStatus()) === 'current';
    } catch (readError) {
      console.error('Failed to read AI consent:', readError);
      return false;
    }
  }
}

async function withdrawOnServer(): Promise<AiConsentKnowledge> {
  try {
    return storedStatus(await setAiProcessingConsent(false));
  } catch (error) {
    console.error('Failed to withdraw AI consent:', error);
    try {
      return await readStoredStatus();
    } catch (readError) {
      console.error('Failed to read AI consent:', readError);
      return 'unknown';
    }
  }
}

export function useAiConsentController(initialStatus: AiConsentStatus) {
  const [status, setStatusState] = useState<AiConsentKnowledge>(initialStatus);
  const statusRef = useRef<AiConsentKnowledge>(initialStatus);
  const [seen, setSeen] = useState(initialStatus);
  if (initialStatus !== seen) {
    setSeen(initialStatus);
    statusRef.current = initialStatus;
    setStatusState(initialStatus);
  }

  const [notice, setNotice] = useState<AiConsentNoticeState>(CLOSED);
  const [revoking, setRevoking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<AiConsentSetting['problem']>(null);
  const savingRef = useRef(false);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);
  const revokingRef = useRef<Promise<void> | null>(null);

  const setStatus = useCallback((next: AiConsentKnowledge) => {
    statusRef.current = next;
    setStatusState(next);
  }, []);

  const settle = useCallback((ok: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(ok);
  }, []);

  const ask = useCallback(() => {
    if (resolverRef.current || revokingRef.current) {
      return Promise.resolve(false);
    }
    setNotice({
      ...CLOSED,
      open: true,
      updated: statusRef.current === 'outdated',
    });
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      setStatus(await readStoredStatus());
    } catch (error) {
      console.error('Failed to read AI consent:', error);
      setStatus('unknown');
    }
  }, [setStatus]);

  const ensure = useCallback(async () => {
    if (revokingRef.current) await revokingRef.current;
    if (statusRef.current === 'unknown') await refresh();
    return statusRef.current === 'current' ? true : ask();
  }, [ask, refresh]);

  const onRequired = useCallback(() => {
    setStatus('none');
    return ask();
  }, [ask, setStatus]);

  const onRefused = useCallback(() => setStatus('none'), [setStatus]);

  const onContinue = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setNotice((current) => ({ ...current, saving: true, failed: false }));
    const granted = await grantOnServer();
    savingRef.current = false;
    if (!granted) {
      setNotice((current) => ({ ...current, saving: false, failed: true }));
      return;
    }
    setStatus('current');
    setProblem(null);
    setNotice((current) => ({ ...current, open: false, saving: false }));
    settle(true);
  };

  const onNotNow = () => {
    if (savingRef.current) return;
    setNotice((current) => ({ ...current, open: false }));
    settle(false);
  };

  const turnOn = () => {
    if (revokingRef.current) return;
    void ask();
  };

  const turnOff = () => {
    if (revokingRef.current || savingRef.current) return;
    setProblem(null);
    setRevoking(true);
    const run = withdrawOnServer().then((stored) => {
      setStatus(stored);
      if (stored === 'unknown') setProblem('unknown');
      else setProblem(stored === 'none' ? null : 'stillOn');
      revokingRef.current = null;
      setRevoking(false);
    });
    revokingRef.current = run;
  };

  const recheck = () => {
    if (checking) return;
    setChecking(true);
    void refresh().then(() => {
      setProblem(statusRef.current === 'unknown' ? 'unknown' : null);
      setChecking(false);
    });
  };

  const gate = useMemo<AiConsentGate>(
    () => ({
      consented: status === 'current',
      ensure,
      onRequired,
      onRefused,
      review: ask,
    }),
    [status, ensure, onRequired, onRefused, ask]
  );

  const setting: AiConsentSetting = {
    state: status === 'unknown' ? 'unknown' : status === 'none' ? 'off' : 'on',
    revoking,
    checking,
    problem,
    turnOn,
    turnOff,
    recheck,
  };

  return {
    gate,
    setting,
    notice,
    onContinue,
    onNotNow,
  };
}
