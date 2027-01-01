'use client';

import { Loader2, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { GroupMemberRow } from '@/components/groups/member-picker/group-member-row';
import { PickRejectionLine } from '@/components/groups/member-picker/pick-rejection-line';
import { RosterStatus } from '@/components/groups/member-picker/roster-status';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateChatGroup } from '@/hooks/social/circle/use-chat-groups';
import { useFriendRoster } from '@/hooks/social/circle/use-friend-roster';
import { useMemberPicks } from '@/hooks/social/circle/use-member-picks';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';
import { labelFor } from './profile-identity';

const GROUP_NAME_MAX_LENGTH = 60;

interface CreateGroupFormProps {
  onCreated: () => void;
  onAddFriend?: () => void;
}
export function CreateGroupForm({
  onCreated,
  onAddFriend,
}: CreateGroupFormProps) {
  const t = useTranslations('groups.createGroup');
  const info = useTranslations('groups.info');
  const tGroups = useTranslations('groups');
  const roster = useFriendRoster();
  const createGroup = useCreateChatGroup();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');

  const friends = (roster.data ?? []).filter((m) => m.status === 'accepted');
  const picker = useMemberPicks(friends);
  const filtered = friends.filter((m) =>
    labelFor(m.profile).toLowerCase().includes(query.trim().toLowerCase())
  );

  const canSubmit =
    name.trim().length > 0 &&
    picker.picks.length > 0 &&
    roster.settled &&
    !picker.blocked &&
    !createGroup.isPending;

  const submit = () => {
    if (!canSubmit) return;
    const submitted = picker.picks;
    picker.clearRejection();
    createGroup.mutate(
      { name: name.trim(), memberUserIds: submitted },
      {
        onSuccess: () => {
          toast.success(t('created'));
          setName('');
          picker.reset();
          onCreated();
        },
        onError: (error) => picker.reject(error, submitted),
      }
    );
  };

  if (roster.data && friends.length === 0) {
    if (!roster.settled)
      return (
        <RosterStatus
          failed={roster.refreshFailed}
          retrying={roster.retrying}
          onRetry={roster.retry}
        />
      );

    return (
      <SurfaceState
        action={
          onAddFriend ? (
            <Button type="button" onClick={onAddFriend} size="sm" variant="ink">
              {t('addFriendCta')}
            </Button>
          ) : undefined
        }
        cast={CIRCLE_CAST}
        compact
        kind="empty"
        subtitle={t('noFriends')}
        title={t('emptyTitle')}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="group-name"
          className="block font-medium text-kallo-text text-sm"
        >
          {t('nameLabel')}
        </label>
        <Input
          id="group-name"
          value={name}
          disabled={createGroup.isPending}
          onChange={(event) => setName(event.target.value)}
          placeholder={t('namePlaceholder')}
          maxLength={GROUP_NAME_MAX_LENGTH}
          autoComplete="off"
          className="h-11 rounded-xl border-kallo-border bg-card text-kallo-text"
        />
      </div>

      {roster.data === undefined ? (
        <RosterStatus
          failed={roster.failed}
          retrying={roster.retrying}
          onRetry={roster.retry}
        />
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium text-kallo-text">
              {t('membersLabel')}
            </span>
            <span aria-live="polite" className="text-kallo-text-muted">
              {t('membersCount', { count: picker.picks.length })}
            </span>
          </div>
          <div className="relative">
            <Search
              aria-hidden
              className="absolute top-1/2 left-3 size-icon-inline -translate-y-1/2 text-kallo-text-muted"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={info('searchPlaceholder')}
              placeholder={info('searchPlaceholder')}
              autoComplete="off"
              className="h-11 rounded-xl border-kallo-border bg-card pl-9 text-kallo-text"
            />
          </div>
          <div
            style={{ height: `min(32dvh, ${friends.length * 60 - 4}px)` }}
            className="overflow-y-auto"
          >
            {filtered.length === 0 ? (
              <p className="py-3 text-center text-kallo-text-muted text-sm">
                {t('noMatches')}
              </p>
            ) : (
              <ul className="space-y-1">
                {filtered.map((member) => (
                  <GroupMemberRow
                    key={member.friendshipId}
                    member={member}
                    disabled={createGroup.isPending}
                    isSelected={picker.selected.has(member.profile.userId)}
                    onToggle={() => picker.toggle(member.profile.userId)}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {roster.refreshFailed && (
        <InlineRetry
          layout="adjacent"
          isRetrying={roster.retrying}
          message={tGroups('friendsLoadError')}
          onRetry={roster.retry}
        />
      )}

      <div ref={picker.actionsRef} className="space-y-4">
        <PickRejectionLine
          rejection={picker.rejection}
          members={friends}
          failedLabel={t('createError')}
        />
        <Button
          type="button"
          onClick={submit}
          disabled={!canSubmit}
          className="h-11 w-full rounded-xl"
        >
          {createGroup.isPending && <Loader2 className="animate-spin" />}
          {createGroup.isPending ? t('creating') : t('submit')}
        </Button>
      </div>
    </div>
  );
}
