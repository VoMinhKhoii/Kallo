'use client';

import { Check, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { PremiumChip } from '@/components/billing/premium-chip';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { PortionReadout } from '@/components/groups/meal-invites/portion-readout';
import { SEAT_COLORS } from '@/components/groups/share-meal/portion/battery';
import {
  InviteConfirmDialog,
  type InviteConfirmKind,
} from '@/components/shared/invite-confirm/invite-confirm-dialog';
import { ProfileAvatar } from '@/components/shared/profile-avatar';
import {
  useAcceptMealShareInvite,
  useDismissMealShareInvite,
  useStageCheatMealShareInvite,
} from '@/hooks/social/sharing/use-meal-share-invites';
import { useRouter } from '@/i18n/navigation';
import type { MealShareInvite } from '@/lib/actions/meal-sharing/types';
import { toLocalDayKey } from '@/lib/core/date/day-key';

function formatKcal(value: number | null, na: string): string {
  return value == null ? na : `${Math.round(value)} kcal`;
}

function formatG(value: number | null, na: string): string {
  return value == null ? na : `${Math.round(value)}g`;
}

export function InviteCard({ invite }: { invite: MealShareInvite }) {
  const t = useTranslations('groups.invites');
  const router = useRouter();
  const accept = useAcceptMealShareInvite();
  const stageCheat = useStageCheatMealShareInvite();
  const dismiss = useDismissMealShareInvite();
  const na = t('na');
  const senderLabel = labelFor(invite.from);
  const { locked, requirePremium } = usePremiumGuard();
  const isCheat = invite.meal.entryMode === 'cheat';
  const accepting = accept.isPending || stageCheat.isPending;
  const busy = accepting || dismiss.isPending;
  const isSplit = invite.mode === 'split' && !isCheat;
  // Taking a cheat offer is a cheat WRITE, which is gated. Chip it before the
  // tap, so a free user meets the paywall instead of an error toast telling
  // them to try again at something that can never work.
  const cheatLocked = isCheat && locked('cheat_meal');
  const [confirming, setConfirming] = useState<InviteConfirmKind | null>(null);

  /** Land on the day the meal actually arrived on, which is the day it was
   *  EATEN and usually not today — see copy-meal-verbatim's mealSlot option. */
  const openLandedDay = (isoInstant: string) => {
    const day = toLocalDayKey(
      Date.parse(isoInstant),
      new Date().getTimezoneOffset()
    );
    router.push(`/logging?date=${day}`);
  };

  // Both buttons only ASK; the confirm dialog is what acts. A cheat offer
  // meets the paywall before the question, not after the reader has said yes.
  const requestAccept = () => {
    if (isCheat && !requirePremium('cheat_meal')) return;
    setConfirming(isCheat ? 'acceptCheat' : 'accept');
  };

  const confirm = (kind: InviteConfirmKind) => {
    if (busy) {
      return;
    }
    // A cheat offer is not "add this meal" — nobody can say what I ate from
    // where THEY put the sliders. Taking it reopens their spec on my own
    // logging feed, on the day the meal was eaten, and I set my amounts there.
    if (kind === 'acceptCheat') {
      stageCheat.mutate(invite.id, {
        onSuccess: (staged) => openLandedDay(staged.loggedAt),
        onError: () => toast.error(t('error')),
      });
      return;
    }
    if (kind === 'dismiss') {
      dismiss.mutate(invite.id, { onError: () => toast.error(t('error')) });
      return;
    }
    accept.mutate(invite.id, {
      // The copy lands at the SOURCE meal's instant, so "added to your diary"
      // used to point at a day the user was not on and would not find. Take
      // them there, the way the cheat path does.
      onSuccess: (saved) => {
        toast.success(t('accepted'));
        openLandedDay(saved.meal.loggedAt);
      },
      onError: () => toast.error(t('error')),
    });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-kallo-border/60 bg-card p-4 text-kallo-text shadow-sm">
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <ProfileAvatar
            avatarUrl={invite.from.avatarUrl}
            label={senderLabel}
            className="size-[42px]"
          />
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -bottom-0.5 grid size-[18px] place-items-center rounded-full border-2 border-card text-white"
            style={{ backgroundColor: SEAT_COLORS[1] }}
          >
            <Check className="size-2.5" strokeWidth={2.4} />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere font-semibold text-[15px] leading-[1.3]">
            {senderLabel}
          </p>
          <p className="text-kallo-text-muted text-sm leading-tight tracking-[-0.1px]">
            {t(
              isCheat ? 'sharedCheat' : isSplit ? 'sharedSplit' : 'sharedCopy'
            )}
          </p>
        </div>
        {cheatLocked && <PremiumChip />}
      </div>

      <p className="wrap-anywhere max-h-[4lh] overflow-y-auto text-base leading-[1.3] tracking-[-0.2px]">
        {invite.meal.rawInput}
      </p>
      {isSplit && <PortionReadout factor={invite.portionFactor} />}

      <div className="flex flex-wrap items-center justify-between gap-1 tabular-nums">
        <span className="flex flex-wrap gap-x-2.5 text-kallo-text-muted text-xs leading-tight">
          <span>P: {formatG(invite.meal.proteinG, na)}</span>
          <span>C: {formatG(invite.meal.carbohydrateG, na)}</span>
          <span>F: {formatG(invite.meal.fatG, na)}</span>
        </span>
        <span className="ml-auto text-base leading-[1.1]">
          {formatKcal(invite.meal.caloriesKcal, na)}
        </span>
      </div>

      <div className="mt-1 grid grid-cols-2 gap-3 font-medium text-base leading-[1.3] tracking-[-0.2px]">
        <button
          type="button"
          onClick={() => setConfirming('dismiss')}
          disabled={busy}
          className="min-h-9 rounded-full border border-kallo-border px-3 py-1 transition-colors enabled:hover:bg-kallo-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {t('dismiss')}
        </button>
        <button
          type="button"
          onClick={requestAccept}
          disabled={busy}
          aria-busy={accepting}
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-kallo-text px-3 py-1 text-card transition-colors enabled:hover:bg-kallo-text/90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {accepting && <Loader2 className="size-icon-small animate-spin" />}
          {isCheat ? t('acceptCheat') : t('accept')}
        </button>
      </div>

      <InviteConfirmDialog
        kind={confirming}
        senderLabel={senderLabel}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        onConfirm={confirm}
      />
    </div>
  );
}
