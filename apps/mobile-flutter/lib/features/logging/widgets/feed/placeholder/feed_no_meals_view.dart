import 'package:flutter/material.dart';

import '../../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../../shared/widgets/panes/pane_slot.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/feed/view_state.dart';
import '../../composer/empty_state.dart';
import 'loading_skeletons.dart';

/// What the feed shows on a day with nothing in it at all: the empty state or
/// the first-load skeleton. The moment there is a card — saved, staged, or the
/// live turn — [FeedList]'s own scroll view takes over.
///
/// Empty → centered with vertical padding; loading → symmetric 12 padding,
/// full-width ghost cards (the old left timeline gutter is gone, matching web).
class FeedNoMealsView extends StatelessWidget {
  const FeedNoMealsView({
    super.key,
    this.header,
    required this.view,
    required this.dockHeight,
    this.waiting = false,
  });

  final FeedViewState view;
  final bool waiting;

  /// The floating composer dock's measured height, reserved as bottom padding
  /// so the last card can always clear it.
  final double dockHeight;
  final Widget? header;

  @override
  Widget build(BuildContext context) {
    // `viewInsets.bottom` — the keyboard's height THIS frame. `/logging` has no
    // `Scaffold`, so the viewport is not resized by the keyboard; the composer
    // dock lifts itself by this inset and the feed owes the same room. Applied
    // UN-animated, unlike [dockHeight]: the platform already ramps the inset
    // frame by frame, and easing it a second time over 250ms would leave the
    // empty state trailing the composer as the keyboard rises.
    final keyboardInset = MediaQuery.viewInsetsOf(context).bottom;
    final Widget body;
    if (waiting) {
      // 2-item full-width card skeleton (LoggingDaySkeleton).
      body = const LoggingDaySkeleton();
    } else if (view.isEmpty) {
      body = const EmptyState();
    } else {
      body = const SizedBox.shrink();
    }

    if (header != null) {
      return CustomScrollView(
        slivers: [
          SliverToBoxAdapter(child: header),
          SliverToBoxAdapter(
            child: Padding(
              padding: paneInsets(
                context,
                slot: PaneSlot.near,
                bottom: dockHeight + keyboardInset,
              ),
              child: Center(child: body),
            ),
          ),
        ],
      );
    }
    // The loading skeleton uses the same symmetric padding as the real cards;
    // the empty state is centered.
    if (waiting) {
      return SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        padding: paneInsets(
          context,
          slot: PaneSlot.near,
          bottom: dockHeight + keyboardInset,
        ),
        child: body,
      );
    }

    // Centred in the space the composer leaves, not in the raw viewport: the
    // dock is an overlay the feed runs under, so without reserving its height
    // the mark would sit visually low, half-hidden behind the input.
    //
    // The min-height box is what makes `Center` mean anything. A scroll view
    // sizes its child to the content, so a bare `Center` around a short block
    // centres it within its own height — i.e. does nothing, which is why the
    // empty state used to ride at the top.
    return LayoutBuilder(
      builder:
          (context, constraints) => SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: constraints.maxHeight),
              // Animated because the reserved height ARRIVES LATE and in steps: the
              // dock measures itself post-frame, so opening the `/` picker or
              // growing the field to a second line lands as one discrete jump that
              // would teleport the mark. The keyboard's own shift is NOT in
              // here: [keyboardInset] is already a per-frame ramp from the
              // platform, so it sits in the plain padding outside, moving on
              // the same frame as the dock.
              child: Padding(
                padding: EdgeInsets.only(bottom: keyboardInset),
                child: AnimatedPadding(
                  duration: const Duration(milliseconds: 250),
                  curve: Curves.easeOutCubic,
                  padding: EdgeInsets.fromLTRB(
                    0,
                    KalloSpacing.sp6,
                    0,
                    KalloSpacing.sp6 + dockHeight,
                  ),
                  child: Center(child: body),
                ),
              ),
            ),
          ),
    );
  }
}
