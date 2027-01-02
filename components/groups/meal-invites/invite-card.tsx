'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { InviteActions } from '@/components/groups/meal-invites/invite-actions';
import { PortionReadout } from '@/components/groups/meal-invites/portion-readout';
import {
  InviteConfirmDialog,
  type InviteConfirmKind,
} from '@/components/shared/invite-confirm/invite-confirm-dialog';
import { ProfileAvatar } from '@/components/shared/profile-avatar';
import { useInviteResponse } from '@/hooks/social/sharing/use-invite-response';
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
  const na = t('na');
  const senderLabel = labelFor(invite.from);
  const { requirePremium } = usePremiumGuard();
  const isCheat = invite.meal.entryMode === 'cheat';
  const isSplit = invite.mode === 'split' && !isCheat;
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

  const { pending, confirm } = useInviteResponse(invite.id, {
    onAccepted: (saved) => {
      toast.success(t('accepted'));
      openLandedDay(saved.meal.loggedAt);
    },
    onStaged: openLandedDay,
    onGone: () => toast(t('gone')),
    onError: () => toast.error(t('error')),
  });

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
            className="absolute -right-0.5 -bottom-0.5 grid size-[18px] place-items-center rounded-full border-2 border-card bg-kallo-seat-recipient text-white"
          >
            <Check className="size-2.5" />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere font-semibold text-body leading-[1.3]">
            {senderLabel}
          </p>
          <p className="text-kallo-text-muted text-sm leading-tight tracking-[-0.1px]">
            {t(
              isCheat ? 'sharedCheat' : isSplit ? 'sharedSplit' : 'sharedCopy'
            )}
          </p>
        </div>
      </div>

      <p className="wrap-anywhere max-h-[4lh] overflow-y-auto text-base leading-[1.3] tracking-[-0.2px]">
        {invite.meal.rawInput}
      </p>
      {isSplit && <PortionReadout factor={invite.portionFactor} />}

      <div className="flex flex-wrap items-center justify-between gap-1 tabular-nums">
        <span className="flex flex-wrap gap-x-2.5 text-kallo-text-muted text-xs desk:text-sm leading-tight">
          <span>P: {formatG(invite.meal.proteinG, na)}</span>
          <span>C: {formatG(invite.meal.carbohydrateG, na)}</span>
          <span>F: {formatG(invite.meal.fatG, na)}</span>
        </span>
        <span className="ml-auto text-base leading-[1.1]">
          {formatKcal(invite.meal.caloriesKcal, na)}
        </span>
      </div>

      <InviteActions
        acceptLabel={isCheat ? t('acceptCheat') : t('accept')}
        dismissLabel={t('dismiss')}
        onAccept={requestAccept}
        onDismiss={() => setConfirming('dismiss')}
        pending={pending}
      />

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
