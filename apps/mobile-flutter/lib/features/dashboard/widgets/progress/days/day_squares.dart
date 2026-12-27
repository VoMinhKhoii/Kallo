import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../logic/progress/progress_day.dart';
import '../../../logic/progress/progress_history.dart';
import '../../../logic/progress/square_grid.dart';
import '../page/progress_metrics.dart';
import '../weight/weight_ticks.dart';
import 'day_squares_painter.dart';

class DaySquares extends StatelessWidget {
  const DaySquares({
    super.key,
    required this.history,
    required this.grid,
    required this.picked,
    required this.group,
    required this.onDay,
    required this.onMiss,
  });

  final ProgressHistory history;
  final SquareGrid grid;
  final DateTime? picked;
  final DayMark? group;
  final ValueChanged<ProgressDay> onDay;
  final VoidCallback onMiss;

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    final regional = context.regional;
    final months = monthLabels(
      grid.monthStarts,
      width: grid.width,
      regional: regional,
      style: paintedTextStyle(context, dashMeta()),
      scaler: metrics.scaler,
    );
    return SizedBox(
      height: metrics.daysHeader + grid.height,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          for (final month in months)
            Positioned(
              left: month.start,
              top: 0,
              child: ExcludeSemantics(
                child: Text(month.text, maxLines: 1, style: dashMeta()),
              ),
            ),
          Positioned(
            top: metrics.daysHeader,
            left: 0,
            width: grid.gutter,
            height: grid.height,
            child: _weekdays(regional, metrics),
          ),
          Positioned(
            top: metrics.daysHeader,
            left: 0,
            width: grid.width,
            height: grid.height,
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              excludeFromSemantics: true,
              onTapUp: (details) {
                final date = grid.dayAt(details.localPosition);
                final day = date == null ? null : history[date];
                day != null && day.readable ? onDay(day) : onMiss();
              },
              child: CustomPaint(
                painter: DaySquaresPainter(
                  history: history,
                  grid: grid,
                  regional: regional,
                  picked: picked,
                  group: group,
                  onDay: onDay,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _weekdays(Regional regional, ProgressMetrics metrics) =>
      ExcludeSemantics(
        child: MediaQuery.withClampedTextScaling(
          maxScaleFactor: math.max(1, grid.step / kDashMetaLine),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: grid.rowStep - grid.side,
            children: [
              for (final initial in weekdayInitials(regional))
                SizedBox(
                  height: grid.side,
                  child: OverflowBox(
                    maxHeight: double.infinity,
                    alignment: Alignment.centerLeft,
                    child: Text(initial, maxLines: 1, style: dashMeta()),
                  ),
                ),
            ],
          ),
        ),
      );
}

List<String> weekdayInitials(Regional regional) => [
  for (var i = 0; i < 7; i++)
    regional.weekdayInitial(DateTime.utc(2024, 1, 7 + regional.weekStart + i)),
];
