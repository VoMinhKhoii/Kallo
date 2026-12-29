'use client';

import { type Query, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { toggleShareReaction } from '@/lib/domain/social/circle-client';
import {
  entryForShare,
  isEntryFor,
  isFeedQuery,
  mapFeedEntries,
} from '@/lib/domain/social/feed/feed-cache';
import type { ShareReactions } from '@/lib/domain/social/shares/reactions';

function feedsWith(shareId: string) {
  return {
    predicate: (query: Query) =>
      isFeedQuery(query.queryKey) && !!entryForShare(query.state.data, shareId),
  };
}

function setReaction(
  data: unknown,
  shareId: string,
  reactions: ShareReactions,
  expected?: ShareReactions
) {
  return mapFeedEntries(data, (entry) => {
    if (!isEntryFor(entry, shareId)) return entry;
    if (
      expected &&
      (entry.reactions.mine !== expected.mine ||
        entry.reactions.count !== expected.count)
    )
      return entry;
    return { ...entry, reactions };
  });
}

export function useToggleReaction() {
  const t = useTranslations('groups.feed');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (shareId: string) => toggleShareReaction(shareId),
    onMutate: async (shareId) => {
      const filters = feedsWith(shareId);
      await queryClient.cancelQueries(filters);
      const changes = [];
      for (const [key, data] of queryClient.getQueriesData(filters)) {
        const before = entryForShare(data, shareId)?.reactions;
        if (!before) continue;
        const optimistic = {
          mine: !before.mine,
          count: Math.max(0, before.count + (before.mine ? -1 : 1)),
        };
        queryClient.setQueryData(key, setReaction(data, shareId, optimistic));
        changes.push({ key, before, optimistic });
      }
      return changes;
    },
    onError: (_error, shareId, changes) => {
      for (const { key, before, optimistic } of changes ?? []) {
        queryClient.setQueryData(key, (current: unknown) =>
          setReaction(current, shareId, before, optimistic)
        );
      }
      toast.error(t('reactionError'));
    },
    onSuccess: ({ reacted, count }, shareId) => {
      queryClient.setQueriesData(feedsWith(shareId), (current) =>
        setReaction(current, shareId, { mine: reacted, count })
      );
    },
  });
}
