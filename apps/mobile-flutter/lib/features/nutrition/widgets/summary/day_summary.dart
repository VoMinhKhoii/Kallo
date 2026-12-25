import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../models/nutrition/nutrition.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../../shared/widgets/nutrition/composition_bar.dart';
import '../../logic/overview/calorie_change.dart';
import '../../logic/rhythm_logic.dart';
import '../charts/macro_trend_chart.dart';
import '../scope/counted_days_row.dart';
import 'calorie_figure.dart';

class DaySummary extends StatelessWidget {
  const DaySummary({
    super.key,
    required this.macros,
    required this.resolvedRange,
    required this.daySeries,
    required this.calorieAverages,
    required this.previousCalorieAverages,
    required this.daysInRange,
    required this.scope,
    NutritionDayScope? pickedScope,
    required this.onScopeChange,
    required this.dateSpan,
    required this.todayIndex,
    required this.selectedIndex,
    required this.onSelect,
    required this.isEmpty,
  }) : pickedScope = pickedScope ?? scope;

  final List<MacroPattern> macros;
  final String resolvedRange;
  final NutritionDaySeries daySeries;
  final CalorieAverages calorieAverages;
  final CalorieAverages previousCalorieAverages;
  final int daysInRange;
  final NutritionDayScope scope;
  final NutritionDayScope pickedScope;
  final ValueChanged<NutritionDayScope> onScopeChange;
  final String dateSpan;
  final int todayIndex;
  final int? selectedIndex;
  final ValueChanged<int> onSelect;
  final bool isEmpty;

  static const EdgeInsets _inset = EdgeInsets.symmetric(
    horizontal: KalloSpacing.sp4,
  );

  @override
  Widget build(BuildContext context) {
    final composition = buildComposition(macros);
    final calories = macros.where((m) => m.key == 'calories').firstOrNull;
    final counted = calorieAverages.forScope(scope);
    final average = counted.averagePerDay;
    final previous = previousCalorieAverages.forScope(scope).averagePerDay;

    // For multi-day ranges with ≥2 buckets, show the macro-calorie trend chart;
    // a single day has no trend, so it keeps the composition bar.
    final macroSeries =
        daySeries.series
            .where(
              (s) =>
                  s.metric == 'protein' ||
                  s.metric == 'carbohydrate' ||
                  s.metric == 'fat',
            )
            .toList();
    final bucketCount =
        macroSeries.isEmpty ? 0 : macroSeries.first.buckets.length;
    final showTrend = resolvedRange != '1d' && bucketCount >= 2;

    return Container(
      clipBehavior: Clip.antiAlias,
      padding: EdgeInsets.only(
        top: KalloSpacing.sp3,
        bottom: isEmpty ? KalloSpacing.sp3 : 0,
      ),
      decoration: BoxDecoration(
        color: kCardSurface,
        borderRadius: BorderRadius.circular(kCardRadius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: _inset,
            child: CalorieFigure(
              value:
                  selectedIndex == null
                      ? average
                      : calories?.averagePerDay ?? 0,
              dates: dateSpan,
              locale: context.locale.languageCode,
              change:
                  selectedIndex == null && average != null && previous != null
                      ? CalorieChange(
                        average: average,
                        previous: previous,
                        target: calories?.target,
                      )
                      : null,
            ),
          ),
          if (composition.totalKcal > 0 || showTrend && !isEmpty) ...[
            const SizedBox(height: KalloSpacing.sp3),
            Padding(
              padding: _inset,
              child:
                  showTrend
                      ? MacroTrendChart(
                        daySeries: daySeries,
                        todayIndex: todayIndex,
                        selectedIndex: selectedIndex,
                        onSelect: onSelect,
                      )
                      : CompositionBar(segments: composition.segments),
            ),
          ],
          if (!isEmpty) ...[
            const SizedBox(height: KalloSpacing.sp3),
            Padding(
              padding: _inset,
              child: Divider(height: 1, thickness: 1, color: kHairline),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp2),
              child: CountedDaysRow(
                counted: counted.days,
                total: daysInRange,
                scope: scope,
                picked: pickedScope,
                onScopeChange: onScopeChange,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
