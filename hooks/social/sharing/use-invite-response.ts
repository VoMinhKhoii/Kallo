'use client';

import { useRef } from 'react';
import type { ConfirmMealResponse } from '@/lib/actions/meals/types';
import { inviteIsGone } from '@/lib/domain/notifications/invite-outcomes/invite-outcomes';
import {
  useAcceptMealShareInvite,
  useDismissMealShareInvite,
  useRetireMealShareInvite,
  useStageCheatMealShareInvite,
} from './use-meal-share-invites';

interface InviteResponseOptions {
  onAccepted: (saved: ConfirmMealResponse) => void;
  onDismissed?: () => void;
  onStaged?: (loggedAt: string) => void;
  onGone: () => void;
  onError: () => void;
}

export function useInviteResponse(
  inviteId: string | null,
  options: InviteResponseOptions
) {
  const accept = useAcceptMealShareInvite();
  const stage = useStageCheatMealShareInvite();
  const dismiss = useDismissMealShareInvite();
  const retire = useRetireMealShareInvite();
  const inFlight = useRef(false);
  const pending = dismiss.isPending
    ? 'dismiss'
    : accept.isPending || stage.isPending
      ? 'accept'
      : null;

  function confirm(kind: 'accept' | 'acceptCheat' | 'dismiss') {
    if (!inviteId || pending || inFlight.current) return;
    if (kind === 'acceptCheat' && !options.onStaged) return;
    inFlight.current = true;
    const callbacks = {
      onError(error: unknown) {
        if (inviteIsGone(error)) {
          retire(inviteId);
          options.onGone();
        } else {
          options.onError();
        }
      },
      onSettled() {
        inFlight.current = false;
      },
    };
    switch (kind) {
      case 'dismiss':
        dismiss.mutate(inviteId, {
          ...callbacks,
          onSuccess: options.onDismissed,
        });
        break;
      case 'acceptCheat':
        stage.mutate(inviteId, {
          ...callbacks,
          onSuccess: (saved) => options.onStaged?.(saved.loggedAt),
        });
        break;
      case 'accept':
        accept.mutate(inviteId, {
          ...callbacks,
          onSuccess: options.onAccepted,
        });
        break;
    }
  }

  return { pending, confirm } as const;
}
