import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/typography/section_header_row.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/feed_time.dart';
import '../../logic/circle_spacing.dart';
import '../../logic/circle_thread_route.dart';
import 'feed_entry.dart';
import '../../../../shared/regional/regional.dart';

/// Vertical padding between a post and the card edge (12) versus between a
/// post and the separator under it (16) — the canvas' two card metrics.
const double _edgePad = KalloSpacing.sp3;
const double _innerPad = KalloSpacing.sp4;

/// The canvas pulls the action row's bottom margin in by 12 so a post's last
/// ink sits where the post visibly ends, instead of floating above the slack
/// its 44pt tap boxes carry. That pull is paid HERE rather than as a negative
/// margin on the row: Flutter clips hit-testing to a parent's box, so pulling
/// the row itself would take those 12pt off the targets too.
///
/// The canvas value, NOT the row's true slack: the pull is subtracted from
/// the card's own [_edgePad], which is also 12, and a pull larger than the pad
/// it comes out of is a negative inset. The slack merely has to COVER the
/// pull, and the row's true slack is `(44 − tallest glyph) / 2` = 12 under the
/// optically compensated heart at 20.
///
/// That relationship used to live in this sentence alone, one file away from
/// the numbers it depended on — raising a glyph in the action row would have
/// made this arithmetic negative and thrown a layout assert here, in a file
/// that had not changed. It is an assert now.
const double _actionSlack = KalloSpacing.sp3;

/// Guards [_actionSlack] against the row it is measured from: raising an entry
/// in [KalloIcons.optical] now fails HERE, loudly, instead of producing a
/// negative inset at layout time.
bool _slackCoversPull() =>
    _actionSlack <= (KalloIcons.hit - KalloIcons.opticalMax) / 2;

/// One day of the Circle feed: a 14/500 muted [GroupLabel] over a white
/// grouped card holding that day's posts (native pass, 2026-08-31).
///
/// Replaces the old label-plus-rule day separator and the loose posts under
/// it. The rule was doing a card's job — saying "these belong together" —
/// while the posts themselves sat on the canvas with nothing under them, so a
/// day read as a heading followed by three unhoused rows. Grouping the day
/// into the app's card anatomy says the same thing with the surface, and the
/// label drops to the quiet tier the rest of the app uses above a card.
class FeedDayGroup extends StatelessWidget {
  const FeedDayGroup({
    required this.date,
    required this.entries,
    this.scope,
    super.key,
  });

  final DateTime date;
  final List<CircleFeedEntry> entries;

  /// The feed these posts were read from, carried down so a post's reply glyph
  /// can name it in the thread URL it pushes.
  final String? scope;

  @override
  Widget build(BuildContext context) {
    assert(
      _slackCoversPull(),
      'the action row\'s tallest glyph outgrew the slack _actionSlack is '
      'pulled out of — see KalloIcons.optical',
    );
    final label = threadDayLabel(date, regional: context.regional);
    final text = switch (label.kind) {
      ThreadDayLabelKind.today => tr('groups.wall.todayLabel'),
      ThreadDayLabelKind.yesterday => tr('groups.wall.yesterdayLabel'),
      ThreadDayLabelKind.date => label.dateLabel!,
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GroupLabel(text),
        const SizedBox(height: KalloSpacing.sp3),
        GroupedListCard(
          separatorInset: kContentRail,
          children: [
            for (var i = 0; i < entries.length; i++)
              Padding(
                key: ValueKey(entries[i].meal.shareId),
                padding: EdgeInsets.only(
                  top: i == 0 ? _edgePad : _innerPad,
                  bottom:
                      (i == entries.length - 1 ? _edgePad : _innerPad) -
                      _actionSlack,
                ),
                child: _post(context, entries[i]),
              ),
          ],
        ),
      ],
    );
  }

  /// The FEED composes the post's navigation, not [FeedEntry]: the widget
  /// draws a post and takes what its tap and its reply glyph do as callbacks,
  /// which is what lets the thread page draw the same post with no tap target
  /// and a composer focus of its own (`thread/thread_body.dart`).
  Widget _post(BuildContext context, CircleFeedEntry entry) => FeedEntry(
    entry: entry,
    scope: scope,
    onOpen:
        () => openCircleThread(
          context,
          shareId: entry.meal.shareId,
          scope: scope,
        ),
    // `compose: true`: the glyph used to open a composer under the post, so
    // the page it pushes now arrives with the field focused.
    onReply:
        () => openCircleThread(
          context,
          shareId: entry.meal.shareId,
          scope: scope,
          compose: true,
        ),
  );
}
