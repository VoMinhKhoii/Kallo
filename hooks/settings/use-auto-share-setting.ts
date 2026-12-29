'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  readAutoShareToCircle,
  setAutoShareToCircle,
} from '@/lib/actions/visibility/sharing-preferences';

export type AutoShareState = 'on' | 'off' | 'unknown';
export type AutoShareProblem = 'stillOn' | 'stillOff' | 'unknown' | null;

export interface StoredSharingAnswer {
  userId: string;
  enabled: boolean;
  chosen: boolean;
}

async function readStored(userId: string): Promise<AutoShareState> {
  try {
    const stored = await readAutoShareToCircle();
    if (stored.userId !== userId) return 'unknown';
    return stored.autoShareToCircle ? 'on' : 'off';
  } catch (error) {
    console.error('[auto-share] read failed', error);
    return 'unknown';
  }
}

async function writeThenConfirm(
  userId: string,
  next: boolean
): Promise<AutoShareState> {
  try {
    await setAutoShareToCircle(next, userId);
    return next ? 'on' : 'off';
  } catch (error) {
    console.error('[auto-share] write failed', error);
    return readStored(userId);
  }
}

function problemFor(
  state: AutoShareState,
  wanted: boolean | null
): AutoShareProblem {
  if (state === 'unknown') return 'unknown';
  if (wanted === null || state === (wanted ? 'on' : 'off')) return null;
  return wanted ? 'stillOff' : 'stillOn';
}

export function useAutoShareSetting({
  userId,
  initialValue,
  onStored,
}: {
  userId: string;
  initialValue: boolean;
  onStored: (stored: StoredSharingAnswer) => void;
}) {
  const router = useRouter();
  const [state, setState] = useState<AutoShareState>(
    initialValue ? 'on' : 'off'
  );
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [saving, setSaving] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);

  const [seen, setSeen] = useState(initialValue);
  if (initialValue !== seen && saving === null && !checking) {
    setSeen(initialValue);
    setState(initialValue ? 'on' : 'off');
  }

  const settle = (stored: AutoShareState, asked: boolean | null) => {
    inFlight.current = false;
    setSaving(null);
    setChecking(false);
    setState(stored);
    if (stored === 'unknown') return;
    const enabled = stored === 'on';
    if (enabled === asked) setWanted(null);
    onStored({ userId, enabled, chosen: enabled === asked });
    router.refresh();
  };

  const change = (next: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setWanted(next);
    setSaving(next);
    void writeThenConfirm(userId, next).then((stored) => settle(stored, next));
  };

  const recheck = () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    void readStored(userId).then((stored) => settle(stored, wanted));
  };

  return {
    state,
    saving,
    checking,
    problem: problemFor(state, wanted),
    change,
    recheck,
  };
}
