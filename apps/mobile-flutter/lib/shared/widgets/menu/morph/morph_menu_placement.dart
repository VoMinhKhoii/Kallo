import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../shell/window/window_layout.dart';
import '../../../../shell/window/window_regions.dart';
import '../../../../theme/kallo_theme.dart';

enum MorphMenuEdge { left, center, right }

typedef MorphMenuSpot = ({Rect item, Offset menu, Offset mouth});

Rect menuPane(WindowLayout layout, Offset anchor) {
  final pane = WindowRegions(layout).paneFor(anchor.dx);
  if (!layout.foldAcross) return pane;
  final fold = layout.size.height / 2;
  return anchor.dy < fold
      ? Rect.fromLTRB(pane.left, 0, pane.right, fold - kFoldGutter / 2)
      : Rect.fromLTRB(
        pane.left,
        fold + kFoldGutter / 2,
        pane.right,
        pane.bottom,
      );
}

Rect menuRoom(BuildContext context, Offset anchor) {
  final layout = WindowLayout.of(context);
  final keyboard = MediaQuery.viewInsetsOf(context).bottom;
  final pane =
      keyboard > 0
          ? WindowRegions(layout).paneFor(anchor.dx)
          : menuPane(layout, anchor);
  final covered = math.max(layout.viewPadding.bottom, keyboard);
  return Rect.fromLTRB(
    pane.left + KalloSpacing.sp2,
    math.max(pane.top, layout.viewPadding.top) + KalloSpacing.sp3,
    pane.right - KalloSpacing.sp2,
    math.min(pane.bottom, layout.size.height - covered) - KalloSpacing.sp2,
  );
}

@immutable
class MorphMenuPlacement {
  MorphMenuPlacement({
    required this.anchor,
    required this.trigger,
    required this.room,
    required this.covers,
    required this.lifts,
    MorphMenuEdge? edge,
  }) : edge =
           edge ??
           (anchor.center.dx < room.center.dx - 0.5
               ? MorphMenuEdge.left
               : MorphMenuEdge.right);

  static const double overhang = KalloSpacing.sp1;
  static const double gap = KalloSpacing.sp1;
  static const double heldGap = KalloSpacing.sp2;
  static const double lift = 1.05;

  final Rect anchor;
  final Offset trigger;
  final Rect room;
  final bool covers;
  final bool lifts;
  final MorphMenuEdge edge;

  bool get _left => edge == MorphMenuEdge.left;
  double get _gap => edge == MorphMenuEdge.center ? KalloSpacing.sp3 : gap;

  BoxConstraints get limits {
    if (covers) {
      return BoxConstraints(
        maxWidth: math.max(0, room.right - anchor.left + overhang),
        maxHeight: math.max(0, anchor.bottom + overhang - room.top),
      );
    }
    final kept =
        lifts ? heldGap + math.min(anchor.height, KalloIcons.hit) : 0.0;
    return BoxConstraints(
      maxWidth: math.max(0, room.width),
      maxHeight: math.max(0, room.height - kept),
    );
  }

  MorphMenuSpot resolve(Size menu) {
    if (covers) {
      return (
        item: anchor,
        menu: anchor.bottomLeft + Offset(-overhang, overhang - menu.height),
        mouth: trigger,
      );
    }
    final (:item, :above) =
        lifts ? _lifted(menu.height) : (item: anchor, above: _goesAbove(menu));
    final space = lifts ? heldGap : _gap;
    return (
      item: item,
      menu: Offset(
        _within(
          switch (edge) {
            MorphMenuEdge.left => item.left,
            MorphMenuEdge.center => item.center.dx - menu.width / 2,
            MorphMenuEdge.right => item.right - menu.width,
          },
          room.left,
          room.right - menu.width,
        ),
        _within(
          above ? item.top - space - menu.height : item.bottom + space,
          room.top,
          room.bottom - menu.height,
        ),
      ),
      mouth:
          lifts
              ? Offset(
                _left ? item.left : item.right,
                above ? item.top : item.bottom,
              )
              : trigger,
    );
  }

  static double _within(double wanted, double low, double high) =>
      math.max(low, math.min(wanted, high));

  bool _goesAbove(Size menu) {
    final needed = _gap + menu.height;
    final below = room.bottom - anchor.bottom;
    final above = anchor.top - room.top;
    return below < needed && (above >= needed || above > below);
  }

  ({Rect item, bool above}) _lifted(double menuHeight) {
    final roomTall = (room.height - heldGap - menuHeight) / anchor.height;
    final roomWide = math.max(1.0, room.width / anchor.width);
    final scale = math.max(0.001, math.min(math.min(lift, roomWide), roomTall));
    final growFrom = _left ? Alignment.centerLeft : Alignment.centerRight;
    final grown = growFrom.inscribe(anchor.size * scale, anchor);
    double fit(double low, double high, double from, double to) =>
        low < from
            ? from - low
            : high > to
            ? to - high
            : 0.0;
    final dx =
        grown.width > room.width + 0.01
            ? 0.0
            : fit(grown.left, grown.right, room.left, room.right);
    final taken = heldGap + menuHeight;
    final below = fit(grown.top, grown.bottom + taken, room.top, room.bottom);
    final above = fit(grown.top - taken, grown.bottom, room.top, room.bottom);
    final goesAbove = above.abs() < below.abs();
    return (
      item: grown.shift(Offset(dx, goesAbove ? above : below)),
      above: goesAbove,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is MorphMenuPlacement &&
      other.anchor == anchor &&
      other.trigger == trigger &&
      other.room == room &&
      other.covers == covers &&
      other.lifts == lifts &&
      other.edge == edge;

  @override
  int get hashCode => Object.hash(anchor, trigger, room, covers, lifts, edge);
}
