import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../../shared/logic/macro_composition.dart';
import '../../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../../shared/widgets/gauge/gauge_readout_type.dart';
import '../../../../../shared/widgets/gauge/macros/macro_dial.dart';
import '../../../../../shared/widgets/motion/once_landed.dart';
import '../../../../../shared/widgets/gauge/rounded_gauge_arc.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';

/// The three macros as bar rows beside the calorie dial, for a short, wide
/// Log (`logMacroBars`).
///
/// Three dials in a row spread the width of that window and stood far from
/// the calorie dial they belong to (owner, 2026-11-30). As rows they are one
/// block beside it: a label, a bar and the dial's own figure, each in a
/// column, so the three bars start and end together.
///
/// A bar reads as its dial does: the macro's pigment up to the share eaten,
/// and past the target a full bar whose tail takes the off-target colour for
/// the share over (see `gaugeOverCapPath`).
class MacroBarRows extends StatelessWidget {
  const MacroBarRows({
    required Map<String, int> this.current,
    required Map<String, int> this.target,
    this.atLeast = const {},
    super.key,
  });

  const MacroBarRows.loading({super.key})
    : current = null,
      target = null,
      atLeast = const {};

  /// Grams eaten so far, keyed by [kCompositionKeys].
  final Map<String, int>? current;

  /// Grams the day is aiming at, keyed by [kCompositionKeys].
  final Map<String, int>? target;

  /// Keys whose [current] is a floor: a meal's unknown value was left out.
  final Set<String> atLeast;

  /// Half the space between two rows.
  static const double _rowPad = KalloSpacing.sp2;

  @override
  Widget build(BuildContext context) => Table(
    columnWidths: const {
      0: IntrinsicColumnWidth(),
      1: FlexColumnWidth(),
      2: IntrinsicColumnWidth(),
    },
    defaultVerticalAlignment: TableCellVerticalAlignment.middle,
    children: [
      for (final key in kCompositionKeys)
        TableRow(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                0,
                _rowPad,
                KalloSpacing.sp3,
                _rowPad,
              ),
              child: _label(key),
            ),
            OnceLanded(
              builder:
                  (context, {required landed}) => _MacroBar(
                    progress: landed ? _progress(key) : 0,
                    color: kCompositionColors[key]!,
                  ),
            ),
            Padding(
              padding: const EdgeInsets.only(left: KalloSpacing.sp3),
              child:
                  current == null
                      ? SkeletonPulse(
                        child: TextBone(gaugeCompactFigure(), width: 72),
                      )
                      : _figure(key),
            ),
          ],
        ),
    ],
  );

  double _progress(String key) {
    final goal = target?[key] ?? 0;
    return goal > 0 ? (current?[key] ?? 0) / goal : 0;
  }

  /// The dial's own title: the glyph in the macro's pigment, the name in
  /// eyebrow capitals.
  Widget _label(String key) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(
        kMacroIcons[key]!,
        size: KalloIcons.data,
        color: kCompositionColors[key],
      ),
      const SizedBox(width: KalloSpacing.sp1),
      Text(
        tr(kMacroLabelKey[key]!).toUpperCase(),
        maxLines: 1,
        style: dashEyebrow(),
      ),
    ],
  );

  /// The dial's two readout lines on one: the figure, then its target.
  Widget _figure(String key) => Text.rich(
    TextSpan(
      children: [
        TextSpan(
          text: '${atLeast.contains(key) ? '≥' : ''}${current![key] ?? 0}g',
        ),
        TextSpan(text: ' /${target![key] ?? 0}g', style: gaugeDenominator()),
      ],
    ),
    maxLines: 1,
    textAlign: TextAlign.end,
    style: gaugeCompactFigure(),
  );
}

class _MacroBar extends StatelessWidget {
  const _MacroBar({required this.progress, required this.color});

  /// Eaten ÷ target; over 1 the bar is full and its tail is the share over.
  final double progress;
  final Color color;

  static const double _height = 8;

  @override
  Widget build(BuildContext context) {
    final over = progress > 1 ? (1 - 1 / progress).clamp(0.04, 1.0) : 0.0;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: progress.clamp(0.0, 1.0)),
      duration:
          MediaQuery.disableAnimationsOf(context)
              ? Duration.zero
              : const Duration(milliseconds: 700),
      curve: Curves.easeOutCubic,
      builder:
          (context, shown, _) => SizedBox(
            height: _height,
            child: Stack(
              fit: StackFit.expand,
              children: [
                _pill(kTrack),
                FractionallySizedBox(
                  alignment: Alignment.centerLeft,
                  widthFactor: shown,
                  child: _pill(color),
                ),
                if (over > 0 && shown == 1)
                  FractionallySizedBox(
                    alignment: Alignment.centerRight,
                    widthFactor: over,
                    child: _pill(RoundedGaugeArc.overFill),
                  ),
              ],
            ),
          ),
    );
  }

  static Widget _pill(Color color) => DecoratedBox(
    decoration: BoxDecoration(
      color: color,
      borderRadius: BorderRadius.circular(KalloRadii.pill),
    ),
  );
}
