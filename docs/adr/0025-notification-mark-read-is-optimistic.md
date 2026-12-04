# 0025. Marking a notification read updates the feed cache before the server answers

Status: Accepted (2026-12-02)
Code: `hooks/notifications/use-notification-state.ts` (`useMarkNotificationRead`, `markReadInCache`, `useMarkNotificationsSeen`)

## Context

`docs/NOTIFICATIONS.md` describes the badge and the seen and read states. Tapping a row on `/activity` marks it read and navigates to what the row points at in the same gesture. If the dim waited for the round trip, the user would leave before the row ever changed.

## Decision

- `useMarkNotificationRead` is optimistic. `onMutate` cancels in-flight feed reads, writes `readAt` into the cached feed through `markReadInCache`, and keeps the previous cache; `onError` rolls it back.
- `markReadInCache` also fills `seenAt` when it is null. The server does the same (`markRead` fills `seen_at`, "Reading implies seeing" in `docs/NOTIFICATIONS.md`), and without it a row tapped straight out of an unseen feed would leave the badge visibly stuck.
- `useMarkNotificationsSeen` takes the newest `createdAt` of the snapshot the user saw, so rows that land during the visit still badge.

## Consequences

Making mark-read wait for the server means the tapped row never visibly dims. Dropping the `seenAt` fill lets the cached feed and the badge disagree until the next refetch.
