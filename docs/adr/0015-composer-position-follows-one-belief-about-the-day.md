# 0015. The composer's position follows one belief about the day, and its spring waits for the first answer

Status: Accepted (2026-12-02)
Code: `hooks/meals/feed/use-feed-controller.ts` (`expectEntries`, `isEmptyComposer`, `animateComposerLayout`, `initiallyHasEntries`), `hooks/meals/feed/use-settled-once.ts` (`useSettledOnce`), `components/logging/feed/feed-area.tsx`

## Context

The logging feed works like a chat. Before anything is logged the composer sits centred with the prompt. Once there is content it moves down to the bottom while the cards animate in. The position depends on content only, never on the logging mode.

On a cold load the day query is still in flight. Before the page is sent, the server works out whether the day holds anything and passes `initiallyHasEntries`. It is undefined when the server could not answer: no timezone cookie yet on a first visit, or the lookup failed.

The composer has a layout spring for the moment the user logs something: the bar glides down as their first meal card takes the space. While the day query is in flight the composer is docked at the bottom, and an empty day resolving moves it to the centre. With the spring on during that render, every cold load of an empty day ended with the bar visibly flying up the screen.

## Decision

`expectEntries` is the one belief about whether the day holds anything, and everything that depends on it reads it. While the day loads it is `initiallyHasEntries`, falling back to `true` when the server had no answer. Once the query answers it is whether the day has content. `isEmptyComposer` is derived from it.

`animateComposerLayout` comes from `useSettledOnce(day.isDayLoading)`. That hook returns false until `pending` has gone false, and stays false for that render too; it is true only from the render after. The render that delivers the first answer is the one that moves everything, so the spring sits it out and the reposition lands in the same frame as the skeleton clearing, which reads as the page loading. Once settled it stays true even if the day loads again, because a refetch is not a cold load: the composer is already where it belongs, and anything that moves it from there is a real change worth animating.

## Consequences

Turning the spring on in the render that resolves the day brings back the bar flying up the screen on every cold load of an empty day. Turning it off after a refetch removes the glide when the user's first card arrives on a day that was refetched. `hooks/meals/feed/__tests__/composer-settle.test.tsx` pins all three renders.

Splitting `expectEntries` into separate checks again lets the composer, the empty prompt and the skeleton disagree about whether the day is empty.
