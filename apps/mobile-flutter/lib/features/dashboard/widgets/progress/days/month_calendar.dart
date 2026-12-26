import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_day.dart';
import '../../../logic/progress/progress_history.dart';
import '../page/progress_metrics.dart';
import 'day_words.dart';

class MonthCalendar extends StatelessWidget {
  const MonthCalendar({
    super.key,
    required this.history,
    required this.month,
    required this.width,
    required this.picked,
    required this.group,
    required this.onDay,
  });

  final ProgressHistory history;
  final DaySpan month;
  final double width;
  final DateTime? picked;
  final DayMark? group;
  final ValueChanged<ProgressDay> onDay;

  static const double _maxDisc = 34;

  @override
  Widget build(BuildContext context) {
    final lead = weekdaySlot(month.first, context.regional.weekStart);
    final weeks = ((lead + month.length) / 7).ceil();
    final rowHeight = ProgressMetrics.monthHeight / math.max(5, weeks);
    final disc = math.min(_maxDisc, rowHeight - 3);
    final column = width / 7;

    Rect cellOf(DateTime date) {
      final slot = lead + daysFrom(month.first, date);
      return Rect.fromLTWH(
        slot % 7 * column,
        slot ~/ 7 * rowHeight,
        column,
        rowHeight,
      );
    }

    return SizedBox(
      height: ProgressMetrics.monthHeight,
      child: Stack(
        children: [
          for (final run in _runs(lead))
            Positioned.fromRect(
              rect: Rect.fromPoints(
                cellOf(run.first).center - Offset(disc / 2, disc / 2),
                cellOf(run.last).center + Offset(disc / 2, disc / 2),
              ),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color:
                      _faded(DayMark.onTarget)
                          ? KalloColors.heatmapFaint
                          : KalloColors.heatmapOnTarget,
                  borderRadius: BorderRadius.circular(disc / 2),
                ),
              ),
            ),
          for (final date in month.days)
            Positioned.fromRect(
              rect: cellOf(date),
              child: _DayCell(
                date: date,
                day: history[date],
                disc: disc,
                faded: _faded(history[date]?.mark),
                picked: picked == date,
                onDay: onDay,
              ),
            ),
        ],
      ),
    );
  }

  bool _faded(DayMark? mark) => group != null && mark != group;

  List<DaySpan> _runs(int lead) {
    final runs = <DaySpan>[];
    for (final date in month.days) {
      if (history[date]?.mark != DayMark.onTarget) continue;
      final opensRow = (lead + daysFrom(month.first, date)) % 7 == 0;
      final joins =
          !opensRow && runs.isNotEmpty && daysFrom(runs.last.last, date) == 1;
      runs.add(DaySpan(joins ? runs.removeLast().first : date, date));
    }
    return runs;
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.date,
    required this.day,
    required this.disc,
    required this.faded,
    required this.picked,
    required this.onDay,
  });

  final DateTime date;
  final ProgressDay? day;
  final double disc;
  final bool faded;
  final bool picked;
  final ValueChanged<ProgressDay> onDay;

  static const double _dot = 6;

  @override
  Widget build(BuildContext context) {
    final readable = day?.readable ?? false;
    return Semantics(
      label: spokenDay(date, day, context.regional),
      button: readable,
      selected: picked,
      excludeSemantics: true,
      onTap: readable ? () => onDay(day!) : null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: readable ? () => onDay(day!) : null,
        child: Opacity(
          opacity: faded ? 0.25 : 1,
          child: Center(child: _disc()),
        ),
      ),
    );
  }

  Widget _disc() => Container(
    width: disc,
    height: disc,
    decoration: BoxDecoration(color: _fill, shape: BoxShape.circle),
    foregroundDecoration:
        picked
            ? BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: kInk, width: 2),
            )
            : null,
    child: Stack(
      alignment: Alignment.center,
      children: [
        MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.3,
          child: Text(
            '${date.day}',
            maxLines: 1,
            style: dashBody(color: _ink, tabular: true),
          ),
        ),
        if (day?.mark == DayMark.over)
          Positioned(
            bottom: 0,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: KalloColors.heatmapFar,
                shape: BoxShape.circle,
              ),
              child: const SizedBox.square(dimension: _dot),
            ),
          ),
      ],
    ),
  );

  bool get _isToday => day?.isToday ?? false;

  Color? get _fill {
    if (_isToday) return kInk;
    if (day?.mark != DayMark.under) return null;
    return faded ? KalloColors.heatmapFaint : KalloColors.heatmapUnder;
  }

  Color get _ink {
    if (_isToday) return kCardSurface;
    return switch (day?.mark) {
      DayMark.onTarget => faded ? kInk : const Color(0xFF000000),
      DayMark.under || DayMark.over => kInk,
      null => kInkMuted,
    };
  }
}
