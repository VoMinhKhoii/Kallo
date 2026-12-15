'use client';

import { Loader2, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { CircleError } from '@/components/groups/circle-error';
import { SurfaceState } from '@/components/shared/surface-state/surface-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCreateChatGroup } from '@/hooks/social/circle/use-chat-groups';
import { useFriends } from '@/hooks/social/circle/use-friends';
import { CIRCLE_CAST } from '@/lib/brand/illustrations/casts/circle';
import { ApiError } from '@/lib/core/errors/client';
import { GROUP_MEMBER_ROW_HEIGHT, GroupMemberRow } from './group-member-row';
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
  const tLimit = useTranslations('groups.circleLimit');
  const {
    data: members = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useFriends();
  const createGroup = useCreateChatGroup();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  if (isLoading) return <Skeleton className="h-64 rounded-xl" />;
  if (isError) {
    return (
      <CircleError
        compact
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  }

  const friends = members.filter((m) => m.status === 'accepted');
  const memberUserIds = friends
    .map((friend) => friend.profile.userId)
    .filter((id) => selected.has(id));
  const filtered = friends.filter((m) =>
    labelFor(m.profile).toLowerCase().includes(query.trim().toLowerCase())
  );

  const toggle = (userId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });
  };

  const listHeight =
    friends.length * GROUP_MEMBER_ROW_HEIGHT + (friends.length - 1) * 4;
  const canSubmit =
    name.trim().length > 0 &&
    memberUserIds.length > 0 &&
    !createGroup.isPending;

  const submit = () => {
    if (!canSubmit) return;
    createGroup.mutate(
      { name: name.trim(), memberUserIds },
      {
        onSuccess: () => {
          toast.success(t('created'));
          onCreated();
        },
        // Backstop only — CircleAddMenu gates the entry point. A cap that
        // belongs to an invited member surfaces as a 409 whose server message
        // is Vietnamese by contract, so translate rather than echo it.
        onError: (error) =>
          toast.error(
            error instanceof ApiError && error.code === 'CIRCLE_LIMIT_REACHED'
              ? tLimit('memberAtLimit')
              : t('createError')
          ),
      }
    );
  };

  if (friends.length === 0) {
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
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="font-medium text-kallo-text">
            {t('membersLabel')}
          </span>
          <span aria-live="polite" className="text-kallo-text-muted">
            {t('membersCount', { count: memberUserIds.length })}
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
          style={{ height: `min(32dvh, ${listHeight}px)` }}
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
                  isSelected={selected.has(member.profile.userId)}
                  onToggle={() => toggle(member.profile.userId)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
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
  );
}
