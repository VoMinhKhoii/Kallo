import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/text_metrics.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_day.dart';
import '../../../logic/progress/progress_history.dart';
import '../../../logic/progress/square_grid.dart';
import '../../../logic/progress/weight_trend.dart';
import '../days/day_squares.dart';
import '../days/days_card.dart';
import '../../../logic/progress/weight_load.dart';
import '../weight/weight_card.dart';
import '../weight/weight_scale.dart';
import 'progress_hero.dart';
import 'progress_metrics.dart';

typedef ProgressSelection = ({DateTime? day, DayMark? group});

const ProgressSelection kNothingSelected = (day: null, group: null);

class ProgressPage extends StatelessWidget {
  const ProgressPage({
    super.key,
    required this.history,
    required this.view,
    required this.span,
    required this.width,
    required this.gutter,
    required this.weightLoad,
    required this.selection,
    required this.onSelect,
    required this.onConfirm,
    required this.onRetryWeight,
  });

  final ProgressHistory history;
  final ProgressView view;
  final DaySpan span;
  final double width;
  final double gutter;
  final WeightLoad weightLoad;
  final ProgressSelection selection;
  final ValueChanged<ProgressSelection> onSelect;
  final ValueChanged<List<ProgressDay>> onConfirm;
  final VoidCallback onRetryWeight;

  void _pick(DateTime day) =>
      onSelect((day: selection.day == day ? null : day, group: null));

  @override
  Widget build(BuildContext context) {
    final inner = width - ProgressMetrics.cardPadding * 2;
    final weights = history.weightPage(view, span);
    final axis = weights.axis(history.anchorKg);
    final grid =
        view == ProgressView.month
            ? null
            : SquareGrid(
              width: inner,
              gutter: gutter,
              span: span,
              weekStart: context.regional.weekStart,
            );
    final picked =
        selection.day != null && span.contains(selection.day!)
            ? selection.day
            : null;
    final isLatest = span.contains(history.today);
    final pickedLabel =
        picked == null
            ? null
            : pickedDateLabel(
              context,
              picked,
              width: inner,
              beside: [
                (
                  figure: WeightCard.figureOf(
                    weights,
                    picked,
                    isLatest: isLatest,
                  ),
                  unit: tr('dashboard.units.kg'),
                ),
                (
                  figure: DaysCard.figureOf(context, history[picked]),
                  unit: DaysCard.kcalUnit,
                ),
              ],
            );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        WeightCard(
          page: weights,
          scale: WeightScale(
            span: span,
            width: inner,
            gutter: gutter,
            axis: axis,
            grid: grid,
          ),
          isLatest: isLatest,
          load: weightLoad,
          picked: picked,
          pickedLabel: pickedLabel,
          onPick: _pick,
          onRetry: onRetryWeight,
        ),
        const SizedBox(height: ProgressMetrics.cardGap),
        DaysCard(
          history: history,
          span: span,
          width: inner,
          grid: grid,
          picked: picked,
          pickedLabel: pickedLabel,
          group: selection.group,
          onPick: _pick,
          onMiss: () => onSelect(kNothingSelected),
          onGroup:
              (mark) => onSelect((
                day: null,
                group: selection.group == mark ? null : mark,
              )),
          onConfirm: onConfirm,
        ),
      ],
    );
  }
}

double progressGutter(BuildContext context, List<KgAxis> axes) {
  final style = paintedTextStyle(context, dashMeta());
  final scaler = MediaQuery.textScalerOf(context);
  final widest = [
    for (final text in {
      for (final axis in axes) ...[
        axis.low.toStringAsFixed(0),
        axis.high.toStringAsFixed(0),
      ],
      ...weekdayInitials(context.regional),
    })
      lineTextWidth(text, style, scaler),
  ].reduce(math.max);
  return math.max(ProgressMetrics.minGutter, widest + 6);
}

double progressBodyHeight(
  BuildContext context,
  ProgressView view,
  DaySpan span,
  double width,
  double gutter,
) =>
    view == ProgressView.month
        ? ProgressMetrics.monthHeight
        : SquareGrid(
          width: width - ProgressMetrics.cardPadding * 2,
          gutter: gutter,
          span: span,
          weekStart: context.regional.weekStart,
        ).height;
