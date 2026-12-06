# 0028. Circle queries share one cache policy for feeds, threads and read markers

Status: Accepted (2026-12-02)
Code: `hooks/social/circle/use-chat-groups.ts` (`useGroupMealFeed`, `useLeaveChatGroup`), `hooks/social/circle/use-friend-thread-feed.ts` (`useFriendsThreadFeed`, `useFriendsFeedReadMarker`), `hooks/social/circle/use-circle-feed.ts` (`useCircleFeed`), `hooks/social/circle/use-share-thread.ts` (`useShareThread`), `hooks/social/circle/use-friends.ts` (`BLOCK_AFFECTED_KEYS`), `lib/domain/social/query-keys.ts`

## Context

Circle on the web has three kinds of read: the ambient wall (`useCircleFeed`, today's latest share per friend, which also backs the sidebar's "New food log" subtitle), paginated threads (a group's meal feed and the combined Friends thread), and a share's own page. Supabase Realtime is deliberately deferred repo-wide (`docs/NOTIFICATIONS.md`), so the client learns about new shares by polling.

TanStack's `staleTime` applies to a whole infinite query, never to one page. `useDailyMeals` can treat today as live and past days as nearly permanent; a paginated thread cannot.

## Decision

- `useCircleFeed` polls every 30 s (`FEED_POLL_INTERVAL_MS`). The REST contract stays the same if Realtime ever replaces the poll. The timezone offset is part of its key, so a changed offset (DST, travel) cannot serve a feed for the wrong day, and invalidating `circleFeedKeys.all` still matches by prefix.
- `useFriendsThreadFeed` is a separate query from `useCircleFeed`. The wall has to keep its "today, latest per friend" shape for the sidebar; the thread shows every shared meal, paginated.
- Both thread feeds use a `staleTime` of 5 min, the same as `useDailyMeals` uses for a past day. Re-opening a thread within that window reuses every page already scrolled through, scroll position included, instead of refetching and snapping back to today.
- Fetching page 1 of a thread marks it read on the server (`listGroupMealFeed`, `listFriendsThreadFeed`), so that fetch invalidates the sidebar state that shows unread: `chatGroupsKeys.lists()` for a group, `friendsFeedReadMarkerKeys.all` for the Friends thread. A group feed invalidates only the list prefix, never `chatGroupsKeys.all`, because `all` prefixes the feed query too and it would invalidate itself into a loop.
- `useFriendsFeedReadMarker` polls every 30 s, which also picks up past-day meals shared while Circle is open.
- Leaving a group cancels and removes `chatGroupsKeys.detail(groupId)`, which prefixes both the detail and the feed, before refreshing the lists. Back-navigation then cannot render rows the user is no longer allowed to see while an unauthorized refetch is pending.
- A block cuts the pair off everywhere at once, so `useBlockFriend` invalidates every surface in `BLOCK_AFFECTED_KEYS`: friends, the wall, the read marker (its `latestSharedAt` may be the blocked person's share), the Friends thread, share pages, chats and notifications. Removing a friend also invalidates the read marker for the same reason. `hooks/social/circle/__tests__/use-friends.test.tsx` pins the block list.
- `useShareThread` caches a share's page under its own `shareThreadKeys` root, which `isFeedQuery` counts as a feed, so a reaction or reply made on the page reaches the mounted feeds too. A share that is gone resolves to `null` data, an answer the page renders rather than an error to retry. The page starts from the copy of the post in whatever feed it was opened from (`findEntryInFeeds`), so no skeleton is drawn over a meal the reader can see, and the seed carries that feed's `dataUpdatedAt`, so a stale post still refetches in the background. Its `staleTime` matches the feeds' 5 min; replies arrive through the mutation cache, not a refetch.

## Consequences

Invalidating `chatGroupsKeys.all` from the group feed loops forever. A shorter thread `staleTime` snaps readers back to today on every re-open, and a per-page freshness rule is not available. Trimming `BLOCK_AFFECTED_KEYS` leaves a blocked person visible in some cached surface. Seeding the share page with the current time instead of the feed's `dataUpdatedAt` hides a stale post until the next refetch.
