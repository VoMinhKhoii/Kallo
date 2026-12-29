'use client';

import { useEffect, useRef, useState } from 'react';
import type { CircleMember } from '@/lib/actions/groups/types';
import {
  eligiblePicks,
  type PickRejection,
  rejectionFor,
  samePicks,
} from '@/lib/domain/social/group-picks/group-picks';

export function useMemberPicks(eligible: readonly CircleMember[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [rejection, setRejection] = useState<PickRejection | null>(null);
  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (rejection) actionsRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [rejection]);

  const picks = eligiblePicks(selected, eligible);
  const current =
    rejection && samePicks(rejection.picks, picks) ? rejection : null;

  const toggle = (userId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  return {
    selected,
    picks,
    rejection: current,
    blocked: current?.kind === 'limit',
    actionsRef,
    toggle,
    clearRejection: () => setRejection(null),
    reject: (error: unknown, submitted: readonly string[]) =>
      setRejection(rejectionFor(error, submitted)),
    reset: () => {
      setSelected(new Set());
      setRejection(null);
    },
  };
}
