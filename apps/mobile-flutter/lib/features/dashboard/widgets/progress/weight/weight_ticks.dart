import 'package:flutter/widgets.dart';

import '../../../../../shared/logic/text_fit/axis_label_fit.dart';
import '../../../../../shared/regional/regional.dart';
import '../../../../../theme/text_metrics.dart';
import '../page/progress_metrics.dart';
import 'weight_scale.dart';

typedef PlacedLabel = ({String text, double start});

const double _labelGap = 6;

List<PlacedLabel> _clear(List<PlacedLabel> labels, double Function(int) size) {
  final kept = clearAxisLabels(
    Iterable.generate(labels.length),
    (i) => AxisLabelBox(
      left: labels[i].start,
      right: labels[i].start + size(i),
      gap: _labelGap,
      yieldRank: 0,
    ),
  );
  return [
    for (final (i, label) in labels.indexed)
      if (kept.contains(i)) label,
  ];
}

List<PlacedLabel> monthLabels(
  List<({DateTime month, double x})> months, {
  required double width,
  required Regional regional,
  required TextStyle style,
  required TextScaler scaler,
}) {
  double widthOf(String text) => lineTextWidth(text, style, scaler);
  final labels = [
    for (final (:month, :x) in months)
      if (regional.monthName(month.month) case final text)
        (
          text: text,
          start: x.clamp(
            0.0,
            width + ProgressMetrics.cardPadding / 2 - widthOf(text),
          ),
        ),
  ];
  return _clear(labels, (i) => widthOf(labels[i].text));
}

List<PlacedLabel> dayLabels(
  WeightScale scale, {
  required TextStyle style,
  required TextScaler scaler,
}) {
  double widthOf(String text) => lineTextWidth(text, style, scaler);
  final labels = [
    for (final day in scale.span.days)
      if (day.day % 7 == 1)
        (text: '${day.day}', start: scale.xOf(day) - widthOf('${day.day}') / 2),
  ];
  return _clear(labels, (i) => widthOf(labels[i].text));
}

List<PlacedLabel> kgLabels(WeightScale scale, {required double lineHeight}) {
  final labels = [
    for (final kg in scale.rows)
      (text: kg.toStringAsFixed(0), start: scale.yOf(kg) - lineHeight / 2),
  ];
  return clearAxisLabels(
    Iterable.generate(labels.length),
    (i) => AxisLabelBox(
      left: labels[i].start,
      right: labels[i].start + lineHeight,
      gap: 0,
      yieldRank: 0,
    ),
  ).map((i) => labels[i]).toList();
}
