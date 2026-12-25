import 'package:flutter/widgets.dart';

import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_palette.dart';
import '../../../logic/progress/weight_trend.dart';
import '../page/progress_metrics.dart';
import 'weight_scale.dart';

class WeightLinePainter extends CustomPainter {
  WeightLinePainter({
    required this.scale,
    required this.line,
    required this.dot,
    required this.cursor,
  });

  final WeightScale scale;
  final List<WeighIn> line;
  final WeighIn? dot;
  final DateTime? cursor;
  final KalloPaletteId palette = KalloPalette.currentId;

  static const double _stroke = 2.5;
  static const double _dotRadius = 5.5;

  @override
  void paint(Canvas canvas, Size size) {
    final grid =
        Paint()
          ..color = KalloColors.plotGrid
          ..strokeWidth = 1;
    for (final kg in scale.rows) {
      final y = scale.yOf(kg);
      canvas.drawLine(Offset(scale.gutter, y), Offset(size.width, y), grid);
    }
    canvas.save();
    canvas.clipRect(
      Rect.fromLTRB(
        scale.gutter,
        -_dotRadius,
        size.width + ProgressMetrics.cardPadding,
        size.height,
      ),
    );
    _paintLine(canvas);
    if (cursor != null) {
      final x = scale.xOf(cursor!);
      canvas.drawLine(
        Offset(x, ProgressMetrics.plotTop),
        Offset(x, ProgressMetrics.plotTop + ProgressMetrics.plotHeight),
        Paint()
          ..color = KalloColors.text25
          ..strokeWidth = 1,
      );
    }
    canvas.restore();
    if (dot != null) _paintDot(canvas, scale.pointOf(dot!));
  }

  void _paintLine(Canvas canvas) {
    if (line.length < 2) return;
    final path = Path();
    for (final (i, weighIn) in line.indexed) {
      final point = scale.pointOf(weighIn);
      i == 0
          ? path.moveTo(point.dx, point.dy)
          : path.lineTo(point.dx, point.dy);
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = KalloColors.weightLine
        ..style = PaintingStyle.stroke
        ..strokeWidth = _stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  void _paintDot(Canvas canvas, Offset center) {
    canvas.drawCircle(
      center,
      _dotRadius + _stroke / 2,
      Paint()..color = KalloColors.elev,
    );
    canvas.drawCircle(
      center,
      _dotRadius - _stroke / 2,
      Paint()..color = KalloColors.weightLine,
    );
  }

  @override
  bool shouldRepaint(WeightLinePainter oldDelegate) =>
      oldDelegate.scale != scale ||
      oldDelegate.line != line ||
      oldDelegate.dot != dot ||
      oldDelegate.cursor != cursor ||
      oldDelegate.palette != palette;
}
