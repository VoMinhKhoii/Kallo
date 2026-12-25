import 'package:flutter/widgets.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../logic/progress/weight_trend.dart';
import '../page/progress_metrics.dart';
import 'weight_line_painter.dart';
import 'weight_scale.dart';
import 'weight_ticks.dart';

class WeightPlot extends StatelessWidget {
  const WeightPlot({
    super.key,
    required this.page,
    required this.scale,
    required this.picked,
    required this.onPick,
    this.spoken,
  });

  final WeightPage page;
  final WeightScale scale;
  final DateTime? picked;
  final ValueChanged<DateTime> onPick;
  final String? spoken;

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    final style = paintedTextStyle(context, dashMeta());
    final ticks =
        scale.grid == null
            ? dayLabels(scale, style: style, scaler: metrics.scaler)
            : monthLabels(
              scale.grid!.monthStarts,
              width: scale.width,
              regional: context.regional,
              style: style,
              scaler: metrics.scaler,
            );
    return Semantics(
      container: spoken != null,
      label: spoken,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        excludeFromSemantics: true,
        onTapUp: (details) {
          final hit = scale.nearest(page.points, details.localPosition.dx);
          if (hit != null) onPick(hit.date);
        },
        child: ExcludeSemantics(
          child: SizedBox(
            height: metrics.plot,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(
                  child: CustomPaint(
                    painter: WeightLinePainter(
                      scale: scale,
                      line: page.line,
                      dot:
                          picked == null
                              ? page.points.lastOrNull
                              : page.on(picked!),
                      cursor: picked,
                    ),
                  ),
                ),
                for (final label in kgLabels(
                  scale,
                  lineHeight: metrics.metaLine,
                ))
                  Positioned(left: 0, top: label.start, child: _label(label)),
                for (final label in ticks)
                  Positioned(
                    left: label.start,
                    top: metrics.tickTop,
                    child: _label(label),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _label(PlacedLabel label) =>
      Text(label.text, maxLines: 1, softWrap: false, style: dashMeta());
}
