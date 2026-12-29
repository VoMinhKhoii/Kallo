'use client';

import { useMemo, useState } from 'react';
import {
  initialsFor,
  labelFor,
} from '@/components/groups/invite/profile-identity';
import type { PortionSeat } from '@/components/groups/share-meal/portion/battery';
import type { CircleMember } from '@/lib/actions/groups/types';
import type { shareMealWithFriends } from '@/lib/domain/social/circle-client';
import {
  evenParts,
  MAX_PARTICIPANTS,
  partsAfterAdd,
  partsAfterRemoval,
  TOTAL_PARTS,
} from '@/lib/domain/social/splits/parts';

export type ShareMealRequest = Parameters<typeof shareMealWithFriends>[0];

export type ShareDraft = ReturnType<typeof useShareDraft>;

export interface ShareViewer {
  label: string;
  initials: string;
  avatarUrl: string | null;
}

export function useShareDraft(viewer: ShareViewer) {
  const [seated, setSeated] = useState<CircleMember[]>([]);
  const [parts, setParts] = useState<number[]>(() => evenParts(2));

  const reset = () => {
    setSeated([]);
    setParts(evenParts(2));
  };

  const add = (member: CircleMember) => {
    if (seated.length + 1 >= MAX_PARTICIPANTS) {
      return;
    }
    setParts(seated.length === 0 ? evenParts(2) : partsAfterAdd(parts));
    setSeated([...seated, member]);
  };

  const removeSeat = (seat: number) => {
    const next = seated.filter((_, i) => i !== seat - 1);
    setParts(next.length === 0 ? evenParts(2) : partsAfterRemoval(parts, seat));
    setSeated(next);
  };

  const seats: PortionSeat[] = useMemo(
    () => [
      {
        id: 'me',
        avatarUrl: viewer.avatarUrl,
        initials: viewer.initials,
        label: viewer.label,
        parts: parts[0],
      },
      ...seated.map((m, i) => ({
        id: m.profile.userId,
        avatarUrl: m.profile.avatarUrl,
        initials: initialsFor(m.profile),
        label: labelFor(m.profile),
        parts: parts[i + 1],
      })),
    ],
    [viewer.avatarUrl, viewer.initials, viewer.label, parts, seated]
  );

  return {
    seated,
    parts,
    seats,
    setParts,
    add,
    removeSeat,
    reset,
    splitEvenly: () => setParts(evenParts(seated.length + 1)),
    atCapacity: seated.length + 1 >= MAX_PARTICIPANTS,
    splitsPayload: () =>
      seated.map((m, i) => ({
        userId: m.profile.userId,
        parts: parts[i + 1],
      })),
    submission: (mealId: string, isSplit: boolean): ShareMealRequest => ({
      mealId,
      friendUserIds: seated.map((m) => m.profile.userId),
      mode: isSplit ? 'split' : 'copy',
      ...(isSplit
        ? {
            myParts: parts[0],
            splits: seated.map((m, i) => ({
              userId: m.profile.userId,
              parts: parts[i + 1],
            })),
          }
        : {}),
    }),
    keptParts: (isSplit: boolean) =>
      isSplit && seated.length > 0 ? parts[0] : TOTAL_PARTS,
  };
}
