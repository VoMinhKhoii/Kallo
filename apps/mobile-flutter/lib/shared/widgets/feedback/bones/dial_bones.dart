import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../logic/macro_composition.dart';
import '../../gauge/calorie_dial.dart';
import '../../gauge/gauge_dial.dart';
import '../../gauge/gauge_readout_type.dart';
import '../../gauge/macros/macro_dial.dart';
import '../../gauge/macros/macro_dial_row.dart';

class CalorieDialBone extends StatelessWidget {
  const CalorieDialBone({super.key})
    : radius = kCalorieDialRadius,
      _isCompact = false;

  const CalorieDialBone.compact({super.key, required this.radius})
    : _isCompact = true;

  final double radius;
  final bool _isCompact;

  @override
  Widget build(BuildContext context) => GaugeDial(
    progress: 0,
    radius: radius,
    fill: KalloColors.track,
    sweepsIn: false,
    primary: GaugeLine.bone(
      _isCompact ? 34 : 84,
      _isCompact ? gaugeFigure() : gaugeHeroFigure(),
    ),
    secondary: GaugeLine.bone(
      _isCompact ? 40 : 56,
      _isCompact ? gaugeCompactUnit() : gaugeUnit(),
    ),
    tertiary: GaugeLine.bone(_isCompact ? 84 : 96, gaugeDenominator()),
  );
}

class MacroDialBones extends StatelessWidget {
  const MacroDialBones({super.key, this.centered = false, this.calorieRadius})
    : _isCompact = false;

  const MacroDialBones.compact({super.key, required this.calorieRadius})
    : centered = false,
      _isCompact = true;

  final bool centered;
  final double? calorieRadius;
  final bool _isCompact;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final lead = calorieRadius;
      final maxRadius = _isCompact ? kCompactMacroDialRadius : kMacroDialRadius;
      final count = kCompositionKeys.length;
      final column =
          (constraints.maxWidth - kMacroDialGutter * (count - 1)) / count;
      final fit = leadRowFit(
        constraints.maxWidth,
        leadingWidth: (lead ?? 0) * 2,
        maxRadius: maxRadius,
      );
      final radius =
          lead == null ? math.min(maxRadius, column / 2) : fit.radius;
      return Row(
        crossAxisAlignment:
            centered ? CrossAxisAlignment.center : CrossAxisAlignment.start,
        children: [
          if (lead != null)
            Padding(
              padding: EdgeInsets.symmetric(horizontal: fit.inset),
              child:
                  _isCompact
                      ? CalorieDialBone.compact(radius: lead)
                      : const CalorieDialBone(),
            ),
          for (final (i, key) in kCompositionKeys.indexed) ...[
            if (i > 0 || lead != null) const SizedBox(width: kMacroDialGutter),
            Expanded(child: _macro(key, radius)),
          ],
        ],
      );
    },
  );

  Widget _macro(String key, double radius) => Column(
    children: [
      MacroDialLabel(key),
      SizedBox(height: _isCompact ? KalloSpacing.sp0_5 : KalloSpacing.sp1_5),
      GaugeDial(
        progress: 0,
        radius: radius,
        fill: KalloColors.track,
        sweepsIn: false,
        primary: GaugeLine.bone(
          _isCompact ? 28 : 36,
          _isCompact ? gaugeCompactFigure() : gaugeFigure(),
        ),
        secondary: GaugeLine.bone(30, gaugeDenominator()),
      ),
    ],
  );
}
