import 'package:flutter/widgets.dart';

import '../../../shared/widgets/brand/wordmark_bar.dart';
import '../../../shell/window/window_layout.dart';
import '../../../shell/window/window_layout_scope.dart';
import '../../../shell/window/window_regions.dart';
import 'paywall_gutter.dart';
import 'paywall_top_inset.dart';

/// The paywall in a window wide enough for two columns and too short to show
/// the table above the pinned buy band: the closed Duo or a phone on its
/// side, or Duo's open display under a pinned video. Stacked, the band
/// covered the whole table there. Side by side, the table is one column and
/// the decision (title, toggle, buttons) the other, both centred on one line
/// under the header.
///
/// The decision takes the side of the system's control column, as the near
/// pane does beside a fold; where the window has a fold, the fold is the
/// seam. Neither side reaches under the control column.
class PaywallSplit extends StatelessWidget {
  const PaywallSplit({
    required this.header,
    required this.table,
    required this.decision,
    super.key,
  });

  /// The close glyph and the wordmark: across the window's top, or beside a
  /// fold at the top of the decision's pane.
  final Widget header;
  final Widget table;
  final Widget decision;

  /// Whether [layout] asks for this arrangement rather than one column: a
  /// short, wide window, or a short one split by a fold (Duo's open display
  /// under a pinned video), where the panes are the two sides.
  static bool fits(WindowLayout layout) =>
      layout.shortWide || layout.compactHeight && layout.twoPane;

  /// The decision's share of a window with no fold, and its bounds. 284 is
  /// the narrowest that sets "Choose your plan" (233pt) on one line and
  /// gives "Monthly plan" (100pt when chosen) 10pt of air on both sides of
  /// its half of the toggle, inside the side's 16pt gutters. Past 340 the
  /// buttons stretch wider than anywhere else in the app.
  static const double _decisionShare = 0.4;
  static const double _decisionMin = 284;
  static const double _decisionMax = 340;

  @override
  Widget build(BuildContext context) {
    final layout = WindowLayout.of(context);
    final sides = _sides(layout);
    final tableGutter = PaywallGutter.forWidth(sides.table.width, alone: true);
    // With no fold the header runs across the window's top, over both
    // sides. Beside a fold it heads the decision's pane, off the fold, and
    // the table leaves its height empty: the two sides then centre in the
    // same band either way, and stand on one centre line.
    final across = !layout.twoPane;
    Widget headed(Widget child, Widget top) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [top, Expanded(child: child)],
    );
    final body = Center(child: SingleChildScrollView(child: decision));
    final split = Stack(
      children: [
        _side(
          context,
          layout,
          sides.table,
          tableGutter,
          across
              ? table
              : headed(table, const SizedBox(height: WordmarkBar.rowHeight)),
          topInset: !across,
        ),
        _side(
          context,
          layout,
          sides.decision,
          PaywallGutter.decision,
          across ? body : headed(body, header),
          topInset: !across,
        ),
      ],
    );
    if (!across) return split;
    final safe = WindowRegions(layout).safe;
    return PaywallTopInset(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: EdgeInsets.only(
              left: safe.left,
              right: layout.size.width - safe.right,
            ),
            // The side insets are taken above, as each side's are below: the
            // header would take them a second time (a phone on its side).
            child: MediaQuery.removePadding(
              context: context,
              removeLeft: true,
              removeRight: true,
              child: MediaQuery.removeViewPadding(
                context: context,
                removeLeft: true,
                removeRight: true,
                child: PaywallGutter(value: tableGutter, child: header),
              ),
            ),
          ),
          Expanded(child: split),
        ],
      ),
    );
  }

  static ({Rect table, Rect decision}) _sides(WindowLayout layout) {
    final regions = WindowRegions(layout);
    if (layout.twoPane) return (table: regions.far, decision: regions.near);
    final safe = regions.safe;
    final width = (safe.width * _decisionShare).clamp(
      _decisionMin,
      _decisionMax,
    );
    return layout.nearLeft
        ? (
          decision: Rect.fromLTWH(safe.left, 0, width, safe.height),
          table: Rect.fromLTRB(safe.left + width, 0, safe.right, safe.bottom),
        )
        : (
          table: Rect.fromLTRB(safe.left, 0, safe.right - width, safe.bottom),
          decision: Rect.fromLTWH(safe.right - width, 0, width, safe.height),
        );
  }

  /// The side's own insets are taken out, as a pane's are, and the window's
  /// layout rides along so the pieces inside still see the whole window.
  static Widget _side(
    BuildContext context,
    WindowLayout layout,
    Rect rect,
    double gutter,
    Widget child, {
    required bool topInset,
  }) => Positioned(
    left: rect.left,
    width: rect.width,
    top: 0,
    bottom: 0,
    child: MediaQuery.removePadding(
      context: context,
      removeLeft: true,
      removeRight: true,
      child: MediaQuery.removeViewPadding(
        context: context,
        removeLeft: true,
        removeRight: true,
        child: WindowLayoutScope(
          layout: layout,
          child: PaywallGutter(
            value: gutter,
            child: topInset ? PaywallTopInset(child: child) : child,
          ),
        ),
      ),
    ),
  );
}
