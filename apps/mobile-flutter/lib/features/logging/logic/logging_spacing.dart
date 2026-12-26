import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';

/// The logging feed's ONE vertical rhythm. Every gap on the tab resolves to one
/// of these four steps, so the day reads as a single stack instead of a pile of
/// blocks each with its own margin.
abstract final class LoggingSpacing {
  /// Between the feed's big blocks: date strip ↔ macro summary ↔ card list ↔
  /// composer.
  ///
  /// **The dense-8 exemption is retired** (native pass, 2026-08-31). This was 8
  /// — the one surface allowed to run tighter than the app's 12px rhythm,
  /// because the feed is a dense scrolling list. On the native canvas the cards
  /// are borderless and separate by surface alone, so at 8 a sent bubble and
  /// the meal card answering it read as one bruised block rather than as two
  /// cards. Everything on the tab is now on the house step, and this token
  /// stays only to keep naming the ROLE ([turn] names the conversational beat).
  static const double block = KalloSpacing.sp3; // 12

  /// The conversational rhythm: one turn to the next, and the parts WITHIN a
  /// turn — divider ↔ message ↔ card. One value for all of them, because the
  /// eye reads them as the same beat and any difference registers as a mistake
  /// rather than as hierarchy.
  ///
  /// 12 is the app-wide rhythm (`kallo-design/mobile.md`), so this is the house
  /// step rather than a new one — and since the native pass it is the ONLY step
  /// between anything stacked on this tab (see [block]).
  static const double turn = KalloSpacing.sp3; // 12

  /// Inside a card: the space above/below every hairline and between the
  /// card's sections.
  static const double section = KalloSpacing.sp3; // 12

  /// Vertical padding on one ingredient / meal-item row. Neighbouring rows sit
  /// `row * 2` apart, so the list breathes at [block] without doubling it.
  static const double row = KalloSpacing.sp1; // 4

  /// A card ↔ the action icons underneath it. Tiny, because the icon buttons
  /// carry their own centring inset.
  static const double actions = KalloSpacing.sp0_5; // 2

  /// The header strip that the week picker morphs inside — its collapsed chip
  /// layer and its expanded day row share this height, or the morph pushes the
  /// feed as it runs. ONE number, because the two layers must agree exactly.
  ///
  /// Sized to the content at 1.0x: a day cell stacks weekday (Meta), day
  /// number (Body), the meal dot (6) and two 2pt gaps inside 4pt of vertical
  /// padding, rounded up to the 2px grid. DERIVED from the type tokens, not
  /// copied: this number was re-derived by hand three times (60 → 58 → 60)
  /// and each move was found by a 1px overflow rather than by a reader. Now a
  /// leading change moves the strip in the same edit that moves the type.
  /// Prefer [stripFor] in layout: only the two text lines grow with Dynamic
  /// Type, and at the 1.3x cap they overflowed the constant by 10pt.
  static final double strip =
      ((_stripText + _stripChrome) / 2).ceilToDouble() * 2;

  /// Everything in the cell that is NOT text: 4+4 padding, 2+2 gaps, the dot.
  static const double _stripChrome = 18;

  /// The text lines inside [strip] — the only part Dynamic Type scales.
  static const double _stripText = kDashMetaLine + kDashBodyLine;

  /// [strip] at the ambient text scale: the fixed chrome (padding, gaps, dot,
  /// slack) plus the two text lines scaled. Equals [strip] at 1.0x.
  static double stripFor(BuildContext context) =>
      (strip - _stripText) + MediaQuery.textScalerOf(context).scale(_stripText);

  /// A card's own inset. Vertical is 12, not the horizontal 16, so the padding
  /// reads EQUAL on all four sides: the first and last lines each carry ~4px of
  /// line-height slack above/below their glyphs, which a flat 16 would stack on
  /// top of. Optical balance, not geometric.
  static const EdgeInsets card = EdgeInsets.fromLTRB(
    KalloSpacing.sp4, // 16
    KalloSpacing.sp3, // 12
    KalloSpacing.sp4,
    KalloSpacing.sp3,
  );

  /// The under-logged-day note's inset inside the composer card: 4 on top and
  /// both sides, none below, where the field's own padding takes over.
  static const EdgeInsets composerNotice = EdgeInsets.fromLTRB(
    KalloSpacing.sp1,
    KalloSpacing.sp1,
    KalloSpacing.sp1,
    0,
  );

  /// The gap under the composer inside the quick-log SHEET, as ONE continuous
  /// function of the two insets it answers to — [bottomInset] is
  /// `viewPadding.bottom` (the home indicator; `padding` is already zeroed
  /// while the keyboard is up) and [keyboardInset] is `viewInsets.bottom`.
  ///
  /// Continuous, not a branch on `keyboardInset > 0`. On iOS the keyboard inset
  /// RAMPS over ~250ms, so swapping one constant for another the instant it
  /// leaves zero is a step discontinuity: the gap jumped on frame 1 while the
  /// sheet was still travelling. At rest this is the indicator inset + 4 —
  /// exactly what the sheet owed before. As the keyboard rises, its own inset
  /// clears that indicator, so the sheet pays the debt off linearly and floors
  /// at 8, the gap a composer sitting straight on the keyboard wants.
  static double quickLogGap({
    required double bottomInset,
    required double keyboardInset,
  }) => math.max(
    bottomInset + KalloSpacing.sp1 - keyboardInset,
    KalloSpacing.sp2,
  );
}

/// One size and one hit target for every glyph on the logging tab — the action
/// icons beneath the cards are the reference, and the chevrons, steppers,
/// row-removes and composer controls all match them now.
abstract final class LoggingIcons {
  /// Glyph size for every icon-only control.
  ///
  /// Deliberately NOT [KalloIcons.primary]. The app-wide glyph is 24, which
  /// suits a row-leading icon that carries its label; these are dense clusters
  /// of icon-only controls — steppers flanking a number, a chevron on the card
  /// edge, a row-remove — where 24 crowds the card and the controls start to
  /// out-weigh the meal they belong to. This surface stays compact, and the
  /// divergence is the point rather than an oversight.
  ///
  /// 16 → [KalloIcons.tertiary] (18) with the Threads scale (2026-09-01): the
  /// divergence stands, but it now names the app's tertiary tier instead of a
  /// private number, and 16 read as a speck beside a 16pt row label.
  static const double size = KalloIcons.tertiary; // 18

  static const double action = KalloIcons.action;

  /// Square tap target around that glyph — the app-wide target, unchanged.
  static const double hit = KalloIcons.hit;

  static const double wash = 32;
}
