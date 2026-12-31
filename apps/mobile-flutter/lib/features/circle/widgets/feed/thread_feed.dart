import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_refresh.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../../shell/nav/nav_actions.dart';
import '../../data/feed_providers.dart';
import '../../data/feed_time.dart';
import '../../data/local_blocks.dart';
import '../../data/page_reads/circle_page_reads.dart';
import '../states/circle_error.dart';
import '../states/circle_skeleton.dart';
import '../states/group_gone.dart';
import 'feed_day_group.dart';
import 'older_meals_footer.dart';

class ThreadFeed extends ConsumerWidget {
  const ThreadFeed({
    required this.feed,
    required this.header,
    required this.onRefresh,
    required this.onRetry,
    required this.onAddFriend,
    this.scope,
    this.onLeaveGone,
    this.isRetrying = false,
    this.emptyGroupTitle,
    super.key,
  });

  final AsyncValue<SharedMealFeedState> feed;

  /// Over the feed, spanning the page EDGE TO EDGE (the tab row runs full
  /// bleed); it pays its own side inset where it wants one.
  final Widget header;

  /// The pull-to-refresh refetch. It lives HERE rather than around this widget
  /// because the scroll view it must hold open is built in this file — the
  /// iOS control is a sliver, not a wrapper.
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;
  final bool isRetrying;
  final VoidCallback onAddFriend;
  final String? scope;
  final VoidCallback? onLeaveGone;
  final String? emptyGroupTitle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (onLeaveGone case final onBack?) {
      return _stateScroll(context, GroupGone(onBack: onBack));
    }
    return NotificationListener<ScrollNotification>(
      onNotification: (notification) {
        if (notification.metrics.axis == Axis.vertical &&
            notification.depth == 0 &&
            notification.metrics.extentAfter < 400) {
          ref.read(sharedMealFeedProvider(scope).notifier).loadMore();
        }
        return false;
      },
      child: feed.when(
        loading:
            () => _contentScroll(context, [
              const SizedBox(height: KalloSpacing.sp3),
              const CircleWallSkeleton(),
            ]),
        error:
            (_, __) => _stateScroll(
              context,
              CircleErrorCard(
                fitPage: true,
                onRetry: onRetry,
                isRetrying: isRetrying || feed.isLoading,
              ),
            ),
        data: (state) => _dataList(context, state, ref),
      ),
    );
  }

  /// The page's own inset. The side inset is the app-wide 12 on every sliver
  /// under the header; only the BOTTOM differs, and which sliver pays it is
  /// the whole distinction between the two helpers below.
  static EdgeInsets _pad(BuildContext context, double top, double bottom) =>
      paneInsets(context, top: top, bottom: bottom);

  /// The header's own sliver: full width, [KalloSpacing.sp1_5] under the
  /// page title.
  Widget get _headerSliver => SliverPadding(
    padding: const EdgeInsets.only(top: KalloSpacing.sp1_5),
    sliver: SliverList(delegate: SliverChildListDelegate([header])),
  );

  /// The page's one scroll view holding FEED CONTENT: the refresh control,
  /// the header, then [children] as a plain list under it.
  ///
  /// The list pays the bottom inset, because the content is what has to clear
  /// the floating pill nav — without it the last post's action row sits under
  /// the bar. The inset is the bar's measured height, which the shell reports
  /// as the body's bottom padding.
  Widget _contentScroll(BuildContext context, List<Widget> children) =>
      KalloRefreshableScroll(
        onRefresh: onRefresh,
        slivers:
            (bottomInset) => [
              _headerSliver,
              SliverPadding(
                padding: _pad(context, 0, bottomInset),
                sliver: SliverList(delegate: SliverChildListDelegate(children)),
              ),
            ],
      );

  /// The same scroll view holding a SURFACE STATE — empty, failed — instead of
  /// feed content: the header stays at the top, and [state] takes the whole
  /// page under it and sits at the middle of that, because a state pinned to
  /// the header's underside with the page blank beneath reads as content still
  /// loading.
  ///
  /// The header sliver therefore pays NO bottom inset; the inset is paid inside
  /// the fill sliver instead, since a trailing spacer below a sliver that
  /// already fills the viewport lands below the fold and pushes nothing.
  Widget _stateScroll(BuildContext context, Widget state) =>
      KalloRefreshableScroll(
        onRefresh: onRefresh,
        slivers:
            (bottomInset) => [
              _headerSliver,
              SliverLayoutBuilder(
                builder:
                    (context, bounds) => SliverToBoxAdapter(
                      child: ConstrainedBox(
                        constraints: BoxConstraints(
                          minHeight: (bounds.viewportMainAxisExtent -
                                  bounds.precedingScrollExtent)
                              .clamp(0.0, double.infinity),
                        ),
                        child: Padding(
                          padding: _pad(context, KalloSpacing.sp3, bottomInset),
                          child: Center(child: state),
                        ),
                      ),
                    ),
              ),
            ],
      );

  Widget _dataList(
    BuildContext context,
    SharedMealFeedState state,
    WidgetRef ref,
  ) {
    final blocks = ref.watch(localBlocksProvider);
    // Posts by someone the viewer has just blocked leave at once, not when
    // the refetch the block started lands (`local_blocks.dart`).
    final entries = [
      for (final entry in state.entries)
        if (!blocks.hides(entry.friend.userId, entry))
          withoutBlockedReplies(blocks, entry),
    ];
    if (entries.isEmpty) {
      return _stateScroll(context, _empty(context, ref));
    }
    final children = <Widget>[];
    for (final day in groupEntriesByDay(entries)) {
      children.add(const SizedBox(height: KalloSpacing.sp3));
      children.add(
        FeedDayGroup(date: day.date, entries: day.entries, scope: scope),
      );
    }
    if (state.isLoadingMore || state.loadMoreFailed) {
      children.add(
        OlderMealsFooter(scope: scope, loading: state.isLoadingMore),
      );
    }
    return _contentScroll(context, children);
  }

  Widget _empty(BuildContext context, WidgetRef ref) {
    final emptyAction =
        scope == null ? ref.watch(emptyFriendsActionProvider) : null;
    final connected = emptyAction == FriendFeedAction.openLogging;
    final description =
        connected ? 'groups.page.firstShare' : 'groups.page.friendsNoMealToday';
    final action =
        connected ? 'groups.page.openLogging' : 'groups.page.addFriend';
    return KalloSurfaceState(
      area: SurfaceArea.circle,
      kind: scope == null ? SurfaceKind.empty : SurfaceKind.emptyAlt,
      title: emptyGroupTitle ?? tr('groups.page.friendsEmptyTitle'),
      subtitle: scope == null ? tr(description) : null,
      action:
          emptyAction == null
              ? null
              : KalloButton(
                title: tr(action),
                variant: KalloButtonVariant.cta,
                onPressed: connected ? () => goToLogging(context) : onAddFriend,
              ),
    );
  }
}
