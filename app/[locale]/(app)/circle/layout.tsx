import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { CircleAddMenu } from '@/components/groups/circle-add-menu';
import { CircleMealBar } from '@/components/groups/circle-meal-bar';
import { MealInvites } from '@/components/groups/meal-invites/meal-invites';
import { GroupListButton } from '@/components/groups/navigation/group-list-button';
import { ViewSwitcher } from '@/components/groups/navigation/view-switcher';
import { CircleOutageProvider } from '@/components/groups/outage/circle-outage-provider';

/**
 * One tab name for the whole Circle surface, including layout-owned feeds
 * and the client-rendered share thread. The All page repeats the same title.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadata.groups');

  return { title: t('title') };
}

/**
 * The Circle surface as one centered Threads-style column: a compact header,
 * the view-switcher pill row, the pending-invites inbox, and the active feed
 * panel (the "All" friends feed or a group feed) filling the rest of the
 * height. Replaces the old master-detail two-pane layout — there is no list
 * pane anymore, navigation happens through the pill row. The chrome is static,
 * so this stays a Server Component; the dialog, invites, and switcher are the
 * client islands.
 *
 * Group pages portal their info rail into `#circle-info-slot`, an in-flow
 * sibling pushed to the right edge. At `wide:` (see --breakpoint-wide) the
 * column is FIXED to the exact viewport center — both panes fit beside it at
 * full width there, so expanding/collapsing either pane cannot move the feed.
 * Below `wide:` that geometry is impossible (an expanded sidebar would overlap
 * a viewport-centered column), so the column falls back to flow-centering and
 * the rail hands off to the sheet. The slot's empty:hidden removes it entirely
 * on views without a rail (All, direct).
 */
export default async function GroupsLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getTranslations('groups.page');

  return (
    <main className="flex h-full w-full flex-1 justify-end overflow-hidden">
      <div className="wide:fixed wide:inset-y-0 wide:left-1/2 mx-auto wide:mx-0 flex h-full min-h-0 w-full max-w-2xl wide:-translate-x-1/2 flex-col px-4 pt-4 pb-4 has-[[data-circle-outage]]:overflow-y-auto sm:px-5">
        <CircleOutageProvider>
          <header className="mb-3 flex shrink-0 items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-sans-display font-semibold text-h3 text-kallo-text leading-normal tracking-[-0.01em] md:font-bold md:text-lg">
                {t('title')}
              </h1>
            </div>
            <div className="flex min-w-fit flex-1 items-center justify-end gap-1 md:gap-2">
              <GroupListButton />
              <CircleAddMenu />
            </div>
          </header>

          <CircleMealBar />

          <ViewSwitcher />

          {/* empty:hidden — MealInvites renders null when the inbox is empty, so
           * the wrapper's margin doesn't become a phantom gap.
           *
           * No max-h + overflow scroller any more. It existed to cap a long
           * invite LIST so it could not push the feed panel off a short viewport,
           * and the inbox is a deck now — one card tall whatever arrives, so
           * there is nothing to cap. Worse, `overflow-y-auto` made this a scroll
           * container, and the deck's peek layers sit outside the front card's
           * box (~12px above it): they were clipped at rest, which hid the whole
           * deck and left the box with 12px of phantom scroll. */}
          <div className="mb-3 shrink-0 empty:hidden">
            <MealInvites />
          </div>

          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        </CircleOutageProvider>
      </div>

      {/* No padding of its own — the app shell's p-3 gutter already frames
       * this edge, exactly like the left sidebar's. Doubling it here is what
       * made the rail sit deeper than the nav. */}
      <aside
        id="circle-info-slot"
        className="wide:block hidden h-full min-h-0 shrink-0 empty:hidden"
      />
    </main>
  );
}
