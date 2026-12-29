import 'package:flutter/material.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../../logic/macro_composition.dart';
import '../../logic/text_fit/macro_legend_fit.dart';

/// The row under a calorie-share bar: a 14px food glyph and a Caption gram
/// label per macro, spread across the full width. Optional [leading] /
/// [trailing] join the same distribution — a meal card's kcal figure rides in
/// one of them.
///
/// Shared by [MealBlock] and the meal edit sheet, so the legend under every bar
/// in the app is one spacing rule, not one per surface.
class MacroLegend extends StatelessWidget {
  const MacroLegend({
    super.key,
    required this.gramLabels,
    this.leading,
    this.trailing,
    this.columns = false,
    this.compact = false,
  });

  /// Gram label per macro key, in [kCompositionKeys] order where present —
  /// e.g. {'protein': 'P 28g', 'carbohydrate': 'C 52g', 'fat': 'F 9g'}.
  final Map<String, String> gramLabels;
  final Widget? leading;
  final Widget? trailing;
  final bool compact;

  /// Three equal columns, each figure centred in its own — the meal edit
  /// sheet's legend (the owner's ruling: the space either side of every figure
  /// is equal, and fixed). Off everywhere else: Recent meals and the feed card
  /// keep the end-to-end spread. Ignored when [leading] or [trailing] is set.
  final bool columns;

  @override
  Widget build(BuildContext context) {
    // Macros alone (the meal edit sheet): three equal columns, each figure
    // centred in its own, so the space either side of every figure is the
    // same and their positions never move with the numbers (the owner's
    // ruling: "left space of P must equal right space of P").
    // Every macro keeps its own third even when its figure is missing — a
    // dropped slot would slide the other two into the wrong columns.
    if (columns && leading == null && trailing == null) {
      return Row(
        children: [
          for (final key in kCompositionKeys)
            Expanded(
              child: Center(
                child:
                    gramLabels[key] == null
                        ? const SizedBox.shrink()
                        : _entry(key, gramLabels[key]!),
              ),
            ),
        ],
      );
    }
    return LayoutBuilder(
      builder: (context, bounds) {
        final spacing = compact ? KalloSpacing.sp2 : KalloSpacing.sp3;
        final width = macroLegendWidth(
          context,
          gramLabels: gramLabels,
          leading: leading,
          trailing: trailing,
          spacing: spacing,
        );
        final fits = width <= bounds.maxWidth;
        final entries = [
          for (final key in kCompositionKeys)
            if (gramLabels[key] case final label?)
              _entry(key, label, showIcon: !compact || fits),
        ];
        final children = <Widget>[
          if (leading != null) leading!,
          ...entries,
          if (trailing != null) trailing!,
        ];
        if (compact) {
          return Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: spacing,
            runSpacing: 6,
            children: children,
          );
        }
        if (!fits && (leading != null || trailing != null)) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (leading != null)
                Align(alignment: Alignment.centerLeft, child: leading!),
              if (trailing != null)
                Align(alignment: Alignment.centerRight, child: trailing!),
              const SizedBox(height: 6),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: entries,
              ),
            ],
          );
        }
        return Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: children,
        );
      },
    );
  }

  Widget _entry(String key, String label, {bool showIcon = true}) {
    final text = Text(label, style: dashCaption());
    if (!showIcon) return text;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          kMacroIcons[key],
          size: KalloIcons.data,
          color: kCompositionColors[key],
        ),
        const SizedBox(width: KalloSpacing.sp1),
        text,
      ],
    );
  }
}
