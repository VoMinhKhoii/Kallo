import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/feedback/loading/load_gate.dart';
import '../../../shared/widgets/feedback/loading/async_load.dart';
import '../../../shared/data/surface_cast.dart';
import '../../../shared/widgets/surface/kallo_screen.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../../shared/widgets/panes/list_pane.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../data/chat_group_providers.dart';
import '../data/circle_providers.dart';
import '../data/feed_access/readable_feed.dart';
import '../data/feed_providers.dart';
import '../data/local_blocks.dart';
import '../data/page_reads/circle_page_reads.dart';
import '../logic/groups/group_access.dart';
import '../widgets/feed/newest_thread_opener.dart';
import '../widgets/invite/add_friend_sheet.dart';
import '../widgets/invite/circle_add_menu.dart';
import '../widgets/invite/meal_invites.dart';
import '../widgets/invite/requested_invite_scope.dart';
import '../widgets/feed/thread_feed.dart';
import '../widgets/switcher/view_switcher.dart';

class CircleScreen extends ConsumerWidget {
  const CircleScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.watch(circleFeedProvider);
    final selected = ref.watch(circleSelectedViewProvider);
    final feed = ref.watch(readableFeedProvider(selected));
    final detail =
        selected == null ? null : ref.watch(chatGroupDetailProvider(selected));
    final tab =
        ref
            .watch(chatGroupsProvider)
            .valueOrNull
            ?.where((item) => item.id == selected)
            .firstOrNull;
    final name =
        [
          tab?.title,
          detail?.valueOrNull?.name,
        ].nonNulls.where((name) => name.trim().isNotEmpty).firstOrNull;
    final gone =
        detail != null &&
        (isGroupAccessLost(feed) || isGroupAccessLost(detail));
    // The top post of the feed as drawn: posts by someone just blocked have
    // already left it (`local_blocks.dart`).
    final blocks = ref.watch(localBlocksProvider);
    final newest =
        gone
            ? null
            : feed.valueOrNull?.entries
                .where((entry) => !blocks.hides(entry.friend.userId, entry))
                .firstOrNull
                ?.meal
                .shareId;
    return RequestedInviteScope(
      child: NewestThreadOpener(
        shareId: newest,
        scope: selected,
        child: _page(context, ref, selected, feed, name, gone),
      ),
    );
  }

  Widget _page(
    BuildContext context,
    WidgetRef ref,
    String? selected,
    AsyncValue<SharedMealFeedState> feed,
    String? name,
    bool gone,
  ) {
    final failed = feed.hasError && !gone;
    final retrying = failed && ref.watch(circlePageRetryingProvider(selected));
    return Screen(
      bounded: true,
      glow: true,
      bottom: false,
      child: ListPane(
        emptyDetail: Center(
          child: Text(tr('groups.feed.chooseThread'), style: dashMeta()),
        ),
        child: ScrollSeparator(
          // A large LEFT-aligned page title, not a centred header line (native
          // pass, 2026-08-31): 28/700 is the top of the header ramp, and the
          // iOS large-title idiom anchors it to the leading edge with the one
          // action opposite. The 44pt add control sits in the trailing slot, so
          // the title's optical baseline and the glyph's centre still agree.
          header: const Padding(
            padding: EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
            child: _CircleTitleRow(),
          ),
          child: LoadGate(
            key: ValueKey(gone),
            value:
                feed.settled == null
                    ? null
                    : (scope: selected, feed: feed, name: name),
            holds: true,
            builder:
                (context, shown, {required held}) => ThreadFeed(
                  scope: shown == null ? selected : shown.scope,
                  onRefresh: () => _refresh(ref, selected),
                  feed: shown?.feed ?? const AsyncLoading(),
                  onLeaveGone: gone ? () => _leaveGoneGroup(ref) : null,
                  header: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Edge to edge; everything under it keeps the page's inset.
                      ViewSwitcher(showLoadError: !failed),
                      // MealInvitesSection collapses to nothing when there are no
                      // invites, so it owns the gap above itself rather than having
                      // one reserved here for a widget that usually is not there.
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: KalloSpacing.sp3,
                        ),
                        child: MealInvitesSection(showLoadError: !failed),
                      ),
                    ],
                  ),
                  onRetry: () => retryFailedCircleReads(ref, selected),
                  isRetrying: retrying,
                  onAddFriend: () => showAddFriendSheet(context),
                  emptyTitleKey:
                      shown?.scope == null
                          ? 'groups.page.friendsEmptyTitle'
                          : shown?.name == null
                          ? 'groups.page.groupNoActivityUnnamed'
                          : 'groups.page.groupNoActivity',
                  emptyDescriptionKey:
                      shown?.scope == null
                          ? 'groups.page.friendsNoMealToday'
                          : null,
                  emptyNamedArgs: {
                    if (shown?.name case final name?) 'name': name,
                  },
                  // A group with no posts is a box nobody has climbed out of yet; the
                  // friends wall is the capybara still looking for someone.
                  emptyPose:
                      shown?.scope == null
                          ? SurfaceKind.empty
                          : SurfaceKind.emptyAlt,
                  showAddFriend: shown?.scope == null,
                ),
          ),
        ),
      ),
    );
  }

  void _leaveGoneGroup(WidgetRef ref) {
    ref.read(circleSelectedViewProvider.notifier).state = null;
    ref.invalidate(chatGroupsProvider);
  }

  Future<void> _refresh(WidgetRef ref, String? selected) async {
    ref.invalidate(mealShareInvitesProvider);
    ref.invalidate(circleFeedProvider);
    if (selected != null) {
      ref.invalidate(chatGroupDetailProvider(selected));
    }
    try {
      final provider = sharedMealFeedProvider(selected);
      final current = ref.read(provider);
      if (current.hasValue && !current.hasError) {
        await ref.read(provider.notifier).refresh();
      } else {
        ref.invalidate(provider);
        await ref.read(provider.future);
      }
    } catch (_) {
      // The feed owns the cached-content/error policy.
    } finally {
      // Explicit refresh also reconciles membership/unread state, after the
      // feed's read-marker write so the list cannot race ahead of it.
      if (selected != null && ref.context.mounted) {
        ref.invalidate(chatGroupsProvider);
      }
    }
  }
}

/// Page title 28/700 left, the add control 44pt right.
class _CircleTitleRow extends StatelessWidget {
  const _CircleTitleRow();

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(child: Text(tr('groups.page.title'), style: kPageTitle())),
      const CircleAddMenu(),
    ],
  );
}
