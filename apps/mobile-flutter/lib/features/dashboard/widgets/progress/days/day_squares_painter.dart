import 'package:flutter/rendering.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_palette.dart';
import '../../../logic/progress/progress_day.dart';
import '../../../logic/progress/progress_history.dart';
import '../../../logic/progress/square_grid.dart';
import 'day_words.dart';
import 'progress_legend.dart';

class DaySquaresPainter extends CustomPainter {
  DaySquaresPainter({
    required this.history,
    required this.grid,
    required this.regional,
    required this.picked,
    required this.group,
    required this.onDay,
  });

  final ProgressHistory history;
  final SquareGrid grid;
  final Regional regional;
  final DateTime? picked;
  final DayMark? group;
  final ValueChanged<ProgressDay> onDay;
  final KalloPaletteId palette = KalloPalette.currentId;

  static const double _dot = 5;
  static const double _pinGap = 3;

  double get _corner => grid.side * 0.3;

  @override
  void paint(Canvas canvas, Size size) {
    for (final date in grid.span.days) {
      final rect = grid.rectOf(date);
      final day = history[date];
      if (day?.isToday ?? false) {
        final ink = group == null ? kInk : KalloColors.text25;
        _fill(canvas, rect, ink);
      } else if (day?.mark case final mark?) {
        final faded = group != null && group != mark;
        _fill(
          canvas,
          rect,
          faded ? KalloColors.heatmapFaint : colorOfMark(mark),
        );
      } else {
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromCircle(center: rect.center, radius: _dot / 2),
            const Radius.circular(2),
          ),
          Paint()..color = KalloColors.heatmapEmpty,
        );
      }
    }
    if (picked != null && grid.span.contains(picked!)) _paintPin(canvas);
  }

  void _fill(Canvas canvas, Rect rect, Color color) => canvas.drawRRect(
    RRect.fromRectAndRadius(rect, Radius.circular(_corner)),
    Paint()..color = color,
  );

  void _paintPin(Canvas canvas) => canvas.drawRRect(
    RRect.fromRectAndRadius(
      grid.rectOf(picked!).inflate(_pinGap - 1),
      Radius.circular(_corner + _pinGap - 1),
    ),
    Paint()
      ..color = kInk
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2,
  );

  @override
  SemanticsBuilderCallback get semanticsBuilder =>
      (size) => [
        for (final date in grid.span.days)
          if (history[date] case final day? when day.readable)
            CustomPainterSemantics(
              rect: grid.rectOf(date),
              properties: SemanticsProperties(
                label: spokenDay(date, day, regional),
                textDirection: TextDirection.ltr,
                button: true,
                selected: picked == date,
                onTap: () => onDay(day),
              ),
            ),
      ];

  @override
  bool shouldRepaint(DaySquaresPainter oldDelegate) =>
      oldDelegate.history != history ||
      oldDelegate.grid.width != grid.width ||
      oldDelegate.grid.gutter != grid.gutter ||
      oldDelegate.grid.span != grid.span ||
      oldDelegate.regional != regional ||
      oldDelegate.picked != picked ||
      oldDelegate.group != group ||
      oldDelegate.palette != palette;

  @override
  bool shouldRebuildSemantics(DaySquaresPainter oldDelegate) =>
      shouldRepaint(oldDelegate);
}
