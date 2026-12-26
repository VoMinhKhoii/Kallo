import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../shared/logic/display_format.dart';
import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_day.dart';
import '../../../logic/progress/progress_history.dart';
import '../../../logic/progress/square_grid.dart';
import '../page/progress_hero.dart';
import '../page/progress_metrics.dart';
import 'confirm_row.dart';
import 'day_squares.dart';
import 'month_calendar.dart';
import 'progress_legend.dart';

class DaysCard extends StatelessWidget {
  const DaysCard({
    super.key,
    required this.history,
    required this.span,
    required this.width,
    required this.grid,
    required this.picked,
    required this.pickedLabel,
    required this.group,
    required this.onPick,
    required this.onMiss,
    required this.onGroup,
    required this.onConfirm,
  });

  final ProgressHistory history;
  final DaySpan span;
  final double width;
  final SquareGrid? grid;
  final DateTime? picked;
  final String? pickedLabel;
  final DayMark? group;
  final ValueChanged<DateTime> onPick;
  final VoidCallback onMiss;
  final ValueChanged<DayMark> onGroup;
  final ValueChanged<List<ProgressDay>> onConfirm;

  static const String kcalUnit = 'kcal';

  static String figureOf(BuildContext context, ProgressDay? day) {
    final calories = day?.cell.calories;
    return calories == null
        ? ProgressHero.noFigure
        : formatCount(calories.round(), localeOf(context));
  }

  void _open(ProgressDay day) =>
      day.unconfirmed ? onConfirm([day]) : onPick(day.date);

  @override
  Widget build(BuildContext context) {
    final waiting = history.waitingIn(span);
    return KalloCard(
      padding: const EdgeInsets.fromLTRB(
        ProgressMetrics.cardPadding,
        ProgressMetrics.cardPadding,
        ProgressMetrics.cardPadding,
        ProgressMetrics.cardPadding - ProgressMetrics.legendTuck,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _hero(context),
          if (waiting.isNotEmpty) ...[
            const SizedBox(height: KalloSpacing.sp1),
            ConfirmRow(count: waiting.length, onTap: () => onConfirm(waiting)),
            const SizedBox(height: ProgressMetrics.heroGap - KalloSpacing.sp1),
          ] else
            const SizedBox(height: ProgressMetrics.heroGap),
          AnimatedSwitcher(
            duration: KalloMotion.quick,
            child: KeyedSubtree(key: ValueKey(group), child: _days(context)),
          ),
          const SizedBox(height: KalloSpacing.sp1),
          ProgressLegend(
            view: grid == null ? ProgressView.month : ProgressView.ninetyDays,
            group: group,
            pickedMark: picked == null ? null : history[picked!]?.mark,
            onGroup: onGroup,
          ),
        ],
      ),
    );
  }

  Widget _hero(BuildContext context) {
    if (picked != null) {
      return ProgressHero(
        figure: figureOf(context, history[picked!]),
        unit: kcalUnit,
        date: pickedLabel,
      );
    }
    final mark = group ?? DayMark.onTarget;
    final count = history.count(span, mark);
    return ProgressHero(
      figure: '$count',
      unit: plural('dashboard.progressView.counts.${mark.name}', count),
    );
  }

  Widget _days(BuildContext context) {
    final squares = grid;
    if (squares != null) {
      return DaySquares(
        history: history,
        grid: squares,
        picked: picked,
        group: group,
        onDay: _open,
        onMiss: onMiss,
      );
    }
    return Column(
      children: [
        SizedBox(
          height: ProgressMetrics.of(context).daysHeader,
          child: ExcludeSemantics(
            child: MediaQuery.withClampedTextScaling(
              maxScaleFactor: 1.6,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (final initial in weekdayInitials(context.regional))
                    Expanded(
                      child: Text(
                        initial,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        style: dashMeta(),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        MonthCalendar(
          history: history,
          month: span,
          width: width,
          picked: picked,
          group: group,
          onDay: _open,
        ),
      ],
    );
  }
}
