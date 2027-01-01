'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useMemo, useState } from 'react';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { ShareMealAddLane } from '@/components/groups/share-meal/add-lane';
import { ShareMealDialogFooter } from '@/components/groups/share-meal/footer';
import { ShareMealMeter } from '@/components/groups/share-meal/meter';
import { ShareMealDialogStates } from '@/components/groups/share-meal/states';
import { ShareMealTabs } from '@/components/groups/share-meal/tabs';
import { dialogShell } from '@/components/shared/dialog-shell/dialog-shell';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useLoadGate } from '@/components/shared/placeholder/use-load-gate';
import { ResponsiveModal } from '@/components/shared/responsive-modal';
import { useMyProfile } from '@/hooks/profile/use-profile';
import { useShareDraft } from '@/hooks/social/sharing/use-share-draft';
import { useShareMealWithFriends } from '@/hooks/social/sharing/use-share-meal-with-friends';
import { useShareRoster } from '@/hooks/social/sharing/use-share-roster';
import { useShareSubmit } from '@/hooks/social/sharing/use-share-submit';
import { cn } from '@/lib/core/ui/cn';
import { keptKcal } from '@/lib/domain/social/splits/kept-kcal';

type Mode = 'whole' | 'split';

interface ShareMealDialogProps {
  mealId: string;
  mealName: string;
  totalKcal: number | null;
  trigger: ReactNode;
  /** A cheat meal shares whole only — see ShareMealTabs.allowSplit. */
  copyOnly?: boolean;
}

/**
 * Offer a saved meal to specific friends.
 *
 * Twin of the mobile sheet (`share_meal_sheet.dart`) — same information
 * architecture, same rules, desktop affordances. People at the table are pins
 * above the meter; the list below holds only friends who are not, so nobody is
 * ever listed twice and there is no checkmark column to scan.
 */
export function ShareMealDialog({
  mealId,
  mealName,
  totalKcal,
  trigger,
  copyOnly = false,
}: ShareMealDialogProps) {
  const t = useTranslations('groups.shareMeal');
  const [open, setOpen] = useState(false);
  // Opens on split, except a cheat meal: it can only be shared whole, and has
  // no tabs to switch away from a split it could not send.
  const openingMode: Mode = copyOnly ? 'whole' : 'split';
  const [mode, setMode] = useState<Mode>(openingMode);
  // Not deferred behind `open`: every observer shares `profileKeys.mine`, so
  // the meal cards that each mount this trigger produce ONE fetch, and it is
  // usually already warm — deferring it only made seat 0's pin pop from
  // initials to photo as the dialog opened.
  const { data: me } = useMyProfile();
  const draft = useShareDraft({
    avatarUrl: me?.avatarUrl ?? null,
    initials: t('youInitial'),
    label: t('you'),
  });
  const { seated, seats } = draft;
  const roster = useShareRoster(open, seated);
  if (roster.accessLost && seated.length > 0) draft.reset();
  const { friends } = roster;
  const gate = useLoadGate(roster.isPending ? undefined : true, {
    alone: true,
  });
  const share = useShareMealWithFriends();
  const handleShare = useShareSubmit({
    draft,
    canShare: roster.canShare,
    mealId,
    mode,
    share,
    t,
    onDone: () => handleOpenChange(false),
  });

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      draft.reset();
      setMode(openingMode);
    }
  };

  const unseated = useMemo(
    () =>
      friends.filter(
        (m) => !seated.some((s) => s.profile.userId === m.profile.userId)
      ),
    [friends, seated]
  );

  const kept = keptKcal(totalKcal, draft.keptParts(mode === 'split'));

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={handleOpenChange}
      trigger={trigger}
      title={t('title')}
      subtitle={mealName}
    >
      {/* Scrolls inside the modal body so the footer below keeps the primary
          action in reach, however long the friend list gets. */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[22px]">
        <ShareMealTabs
          allowSplit={!copyOnly}
          mode={mode}
          onChange={setMode}
          splitLabel={t('mode.split')}
          wholeLabel={t('mode.whole')}
          wholeOnlyLabel={t('cheatWholeOnly')}
        />

        {!roster.keepsDraft && (
          <ShareMealDialogStates
            errorBody={t('errorBody')}
            errorTitle={t('errorTitle')}
            emptyBody={t('emptyBody')}
            emptyTitle={t('emptyTitle')}
            hasFriends={friends.length > 0}
            isError={roster.isError}
            isPending={!gate.shown}
            onRetry={roster.retry}
            retryLabel={t('retry')}
          />
        )}

        {(roster.keepsDraft ||
          (gate.shown && !roster.isError && friends.length > 0)) && (
          <>
            <ShareMealMeter
              evenlyLabel={t('splitEvenly')}
              split={mode === 'split'}
              onChange={draft.setParts}
              onRemove={draft.removeSeat}
              onSplitEvenly={draft.splitEvenly}
              seats={seats}
              showEvenly={mode === 'split' && seated.length > 0}
              totalKcal={totalKcal}
            />

            {(roster.refreshFailed || friends.length > 0) && (
              <p className="mt-4 font-sans-display text-xs leading-normal text-kallo-text-muted">
                {t(seated.length === 0 ? 'pickSomeone' : 'addSectionTitle')}
              </p>
            )}
            {roster.refreshFailed ? (
              <InlineRetry
                className="py-4"
                isRetrying={roster.retrying}
                message={t('friendsCheckError')}
                onRetry={roster.retry}
              />
            ) : (
              friends.length > 0 && (
                <ShareMealAddLane
                  atCapacity={draft.atCapacity}
                  emptyLabel={t('allAdded')}
                  onAdd={draft.add}
                  unseated={unseated}
                />
              )
            )}
          </>
        )}
      </div>

      {roster.missing[0] && (
        <p
          className={cn(dialogShell.error, 'mt-3 shrink-0 px-[22px]')}
          role="alert"
        >
          {t('missingFriend', { name: labelFor(roster.missing[0].profile) })}
        </p>
      )}

      <ShareMealDialogFooter
        cancelLabel={t('cancel')}
        disabled={!roster.canShare}
        label={
          seated.length === 0
            ? t('submitEmpty')
            : kept === null
              ? t('submitNoKcal', { count: seated.length })
              : t('submit', { count: seated.length, kcal: kept })
        }
        onCancel={() => handleOpenChange(false)}
        onShare={handleShare}
      />
    </ResponsiveModal>
  );
}
