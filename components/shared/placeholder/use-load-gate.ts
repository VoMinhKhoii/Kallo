'use client';

import { useEffect, useRef, useState } from 'react';

const WAIT_MS = 400;
const KEEP_MS = 400;
const SHOWN_MS = 600;

type Phase = 'settled' | 'waiting' | 'keeping' | 'shown';

function boneAgeOnScreen(): number {
  if (typeof document === 'undefined' || !document.getAnimations) return 0;
  let age = 0;
  for (const animation of document.getAnimations()) {
    const { effect, currentTime } = animation;
    const target = effect instanceof KeyframeEffect ? effect.target : null;
    if (target?.classList.contains('late-bone')) {
      age = Math.max(age, Number(currentTime ?? 0));
    }
  }
  return Math.min(age, SHOWN_MS);
}

export interface LoadGate<T> {
  shown: T | undefined;
  held: boolean;
  age: number;
}

export function useLoadGate<T>(
  value: T | undefined,
  { holds = false, alone = false }: { holds?: boolean; alone?: boolean } = {}
): LoadGate<T> {
  const loading = value === undefined;
  const last = useRef<T | undefined>(undefined);
  const [waited, setWaited] = useState(() =>
    loading && !alone ? boneAgeOnScreen() : 0
  );
  const [storedPhase, setPhase] = useState<Phase>(() => {
    if (!loading) return 'settled';
    return waited >= WAIT_MS ? 'keeping' : 'waiting';
  });

  let phase = storedPhase;
  if (loading && phase === 'settled') phase = 'waiting';
  if (!loading && (phase === 'waiting' || phase === 'shown')) phase = 'settled';
  if (phase !== storedPhase) {
    setPhase(phase);
    if (phase === 'settled') setWaited(0);
  }

  useEffect(() => {
    if (!loading) last.current = value;
  });

  useEffect(() => {
    if (phase === 'waiting') {
      const timer = setTimeout(() => setPhase('keeping'), WAIT_MS - waited);
      return () => clearTimeout(timer);
    }
    if (phase === 'keeping') {
      const timer = setTimeout(() => setPhase('shown'), KEEP_MS);
      return () => clearTimeout(timer);
    }
  }, [phase, waited]);

  const holding = holds && last.current !== undefined;
  const held = phase === 'waiting' && holding;
  return {
    shown: phase === 'settled' ? value : held ? last.current : undefined,
    held,
    age: holding ? SHOWN_MS : waited,
  };
}
