import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/feedback/kallo_refresh.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/local_blocks.dart';
import '../../logic/circle_spacing.dart';
import '../feed/feed_entry.dart';
import '../replies/reply_row.dart';
import 'thread_dock_insets.dart';
import 'thread_states.dart';

/// The thread page's scrolling content: the post, then its replies.
///
/// The post is drawn by the same [FeedEntry] the feed draws, in the same white
/// card — so arriving here reads as the post you tapped moving to the top of
/// its own page rather than as a second rendering of it. Its reply glyph is
/// re-pointed at this page's composer, so a post can never push the thread it
/// is already inside.
///
/// A [CustomScrollView] since 2026-09-22, via [KalloRefreshableScroll]: the
/// app's pull-to-refresh is a sliver ([CupertinoSliverRefreshControl]), so a
/// page that wants it cannot be a [SingleChildScrollView]. That conversion is
/// also what lets the empty state centre itself ([ThreadEmptySliver]).
///
/// It takes [KalloRefreshableScroll]'s `onDrag` keyboard dismissal on purpose,
/// where the old [SingleChildScrollView] defaulted to `manual`: dragging a list
/// with the keyboard up dismisses it on iOS, and a thread is read as much as it
/// is written. The draft survives — only the keyboard goes.
class ThreadBody extends ConsumerWidget {
  const ThreadBody({
    required this.entry,
    required this.scope,
    required this.controller,
    required this.onReply,
    required this.onRefresh,
    required this.dockHeight,
    super.key,
  });

  final CircleFeedEntry entry;

  /// The feed the post was read from, so a heart tapped here lands in THAT
  /// feed's cache even when the Circle tab has another one selected.
  final String? scope;

  final ScrollController controller;

  /// Focuses the page's composer.
  final VoidCallback onReply;

  /// Refetches the post and its replies. Awaited by the refresh control, which
  /// holds the list open for exactly as long as it runs.
  final Future<void> Function() onRefresh;

  /// How much the docked composer covers, so the last reply can clear it.
  final ValueListenable<double> dockHeight;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Replies by someone the viewer has just blocked leave at once, and stop
    // counting toward the post's reply total (`local_blocks.dart`).
    final shown = withoutBlockedReplies(ref.watch(localBlocksProvider), entry);
    final replies = shown.replies;
    return KalloRefreshableScroll(
      controller: controller,
      onRefresh: onRefresh,
      // The builder's bottom inset is ignored on purpose: this is a pushed
      // route, so `MediaQuery.padding.bottom` is the home indicator rather
      // than the shell's pill nav — and the dock already pays it, through the
      // same `threadDockInsets` [ThreadDockTail] reads.
      slivers:
          (_) => [
            SliverPadding(
              padding: paneInsets(context, top: KalloSpacing.sp2),
              sliver: SliverToBoxAdapter(
                child: GroupedListCard(
                  showSeparators: false,
                  children: [
                    Padding(
                      // No bottom pad: the action row's 44pt boxes already
                      // carry 13pt of slack under the glyph ink, exactly as the
                      // feed's day card nets out in `feed_day_group.dart`
                      // (`_actionSlack`).
                      padding: const EdgeInsets.only(top: KalloSpacing.sp3),
                      // No `onOpen`: this page IS the thread, so the post is
                      // not a tap target here — and its reply glyph is
                      // re-pointed at this page's own composer.
                      child: FeedEntry(
                        entry: shown,
                        scope: scope,
                        onReply: onReply,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (replies.isEmpty)
              ThreadEmptySliver(dockHeight: dockHeight)
            else
              _RepliesSliver(
                replies: replies,
                locale: context.locale.languageCode,
                dockHeight: dockHeight,
              ),
          ],
    );
  }
}

/// The replies, their text on the post's own text column.
///
/// A reply's text starts where the post's text starts: the page's inset, the
/// card's [GroupedListCard.contentInset], then [kContentRail], less the
/// reply's own avatar and gap. One geometry in every window: the page inset
/// used to be a fixed 12 here, which lined the text up beside the feed (whose
/// pane edge has no inset) and left it 12pt short of the post's column full
/// screen. The reply's smaller avatar hangs 8pt inside the post author's, so
/// a reply still reads as an answer to the post rather than a sub-thread.
class _RepliesSliver extends StatelessWidget {
  const _RepliesSliver({
    required this.replies,
    required this.locale,
    required this.dockHeight,
  });

  final List<ShareReply> replies;
  final String locale;
  final ValueListenable<double> dockHeight;

  @override
  Widget build(BuildContext context) => SliverPadding(
    padding: EdgeInsets.only(
      left:
          paneInsets(context).left +
          GroupedListCard.contentInset +
          kContentRail -
          kReplyAvatar -
          KalloSpacing.sp2,
      right: KalloSpacing.sp3,
      top: KalloSpacing.sp4,
    ),
    sliver: SliverToBoxAdapter(
      child: ThreadDockTail(
        dockHeight: dockHeight,
        extra: KalloSpacing.sp4,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: KalloSpacing.sp3,
          children: [
            for (final reply in replies)
              ReplyRow(key: ValueKey(reply.id), reply: reply, locale: locale),
          ],
        ),
      ),
    ),
  );
}
