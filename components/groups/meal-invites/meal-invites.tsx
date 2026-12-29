'use client';

import { useTranslations } from 'next-intl';
import { InviteDeck } from '@/components/groups/meal-invites/invite-deck';
import { useCircleOutage } from '@/components/groups/outage/circle-outage-provider';
import { InlineRetry } from '@/components/shared/inline-retry/inline-retry';
import { useQueryRetry } from '@/hooks/recovery/use-query-retry';
import { useMealShareInvites } from '@/hooks/social/sharing/use-meal-share-invites';
import { keptQueryData } from '@/lib/core/errors/kept-query-data';

/**
 * The Circle inbox: pending copy/split offers addressed to me. Renders nothing
 * when empty (no empty-state chrome above the wall). Accepting drops the meal
 * into the day it was eaten; dismissing clears the offer.
 *
 * The offers render as a deck, not a list — see `InviteDeck`. Since only the
 * front one is on screen, the heading carries the count: it is the one place
 * that says how many are waiting, and a screen reader hears it before reaching
 * the single set of buttons below.
 */
export function MealInvites() {
  const t = useTranslations('groups.invites');
  const query = useMealShareInvites();
  const invites = keptQueryData(query).data ?? [];
  const { failed, retrying, retry } = useQueryRetry(query);
  const { quiet } = useCircleOutage();

  // Distinguish a failed fetch from "no invites" — silence here would hide
  // meals a friend actually sent. A quiet retry line, never a heavy card.
  const failure =
    failed && !quiet ? (
      <InlineRetry
        layout="adjacent"
        className="text-center"
        isRetrying={retrying}
        message={t('loadError')}
        onRetry={retry}
      />
    ) : null;

  if (invites.length === 0) {
    return failure && <section>{failure}</section>;
  }

  return (
    <section className="space-y-3 font-sans">
      <h2 className="text-kallo-text-muted text-sm leading-[1.3]">
        {t('title')}
        {invites.length > 1 && (
          // The leading space is a real `{' '}`, not the newline above it —
          // JSX drops whitespace between adjacent expressions, and an
          // accessible name computed from these children would otherwise come
          // out glued: "Shared with you· 3 waiting". `ml-1.5` is visual only.
          <>
            {' '}
            <span className="tabular-nums">
              {t('waiting', { count: invites.length })}
            </span>
          </>
        )}
      </h2>
      <InviteDeck invites={invites} />
      {failure}
    </section>
  );
}
