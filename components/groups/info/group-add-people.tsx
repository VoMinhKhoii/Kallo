'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { PremiumChip } from '@/components/billing/premium-chip';
import { usePremiumGuard } from '@/components/billing/premium-guard-provider';
import { labelFor } from '@/components/groups/invite/profile-identity';
import { GroupMemberRow } from '@/components/groups/member-picker/group-member-row';
import { PickRejectionLine } from '@/components/groups/member-picker/pick-rejection-line';
import { RosterStatus } from '@/components/groups/member-picker/roster-status';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { Input } from '@/components/ui/input';
import { useAddGroupMembers } from '@/hooks/social/circle/use-chat-groups';
import { useFriendRoster } from '@/hooks/social/circle/use-friend-roster';
import { useMemberPicks } from '@/hooks/social/circle/use-member-picks';
import type { ChatGroupDetail } from '@/lib/actions/chat-groups/types';

/** Grow the group from the actor's accepted friends — same Messenger-style
 * picker as creation, scoped to friends not already in the group. */
export function GroupAddPeople({ group }: { group: ChatGroupDetail }) {
  const t = useTranslations('groups.info');
  const tGroups = useTranslations('groups');
  const roster = useFriendRoster();
  const addMembers = useAddGroupMembers(group.id);
  const { locked, requirePremium } = usePremiumGuard();
  const [query, setQuery] = useState('');

  const memberIds = new Set(group.members.map((member) => member.userId));
  const candidates = (roster.data ?? []).filter(
    (m) => m.status === 'accepted' && !memberIds.has(m.profile.userId)
  );
  const picker = useMemberPicks(candidates);
  const filtered = candidates.filter((m) =>
    labelFor(m.profile).toLowerCase().includes(query.trim().toLowerCase())
  );

  const submit = () => {
    if (
      picker.picks.length === 0 ||
      picker.blocked ||
      !roster.settled ||
      addMembers.isPending
    ) {
      return;
    }
    if (!requirePremium('unlimited_circle')) return;
    const submitted = picker.picks;
    picker.clearRejection();
    addMembers.mutate(submitted, {
      onSuccess: () => {
        toast.success(t('added'));
        picker.reset();
        setQuery('');
      },
      onError: (error) => picker.reject(error, submitted),
    });
  };

  if (roster.data === undefined) {
    return (
      <RosterStatus
        failed={roster.failed}
        retrying={roster.retrying}
        onRetry={roster.retry}
      />
    );
  }

  if (candidates.length === 0) {
    return (
      <p className="px-1.5 font-sans-display text-[12px] text-kallo-text-muted">
        {t('everyoneIn')}
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-icon-inline -translate-y-1/2 text-kallo-text-muted" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('searchPlaceholder')}
          autoComplete="off"
          className="border-kallo-border bg-card pl-9 font-sans-display text-kallo-text"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="px-1.5 py-1 font-sans-display text-[12px] text-kallo-text-muted">
          {t('noMatches')}
        </p>
      ) : (
        <ul className="max-h-[32vh] overflow-y-auto">
          {filtered.map((member) => (
            <GroupMemberRow
              key={member.friendshipId}
              member={member}
              isSelected={picker.selected.has(member.profile.userId)}
              onToggle={() => picker.toggle(member.profile.userId)}
            />
          ))}
        </ul>
      )}

      {roster.refreshFailed && (
        <InlineRetry
          layout="adjacent"
          isRetrying={roster.retrying}
          message={tGroups('friendsLoadError')}
          onRetry={roster.retry}
        />
      )}

      {(picker.rejection || picker.picks.length > 0) && (
        <div ref={picker.actionsRef} className="space-y-2.5">
          <PickRejectionLine
            rejection={picker.rejection}
            members={candidates}
            failedLabel={t('addError')}
          />

          {picker.picks.length > 0 && (
            <button
              type="button"
              onClick={submit}
              disabled={
                addMembers.isPending || picker.blocked || !roster.settled
              }
              className="inline-flex w-full items-center justify-center rounded-xl bg-kallo-btn px-4 py-2 font-medium font-sans-display text-[13px] text-kallo-btn-ink transition-colors hover:bg-kallo-btn/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('addCta')} · {picker.picks.length}
              {locked('unlimited_circle') && <PremiumChip className="ml-2" />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
