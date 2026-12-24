library;

import 'package:flutter/painting.dart';

import '../../../shared/logic/text_fit/axis_label_fit.dart';

const double _labelGap = 6;

List<String> fitBucketLabels({
  required List<String> labels,
  required double columnWidth,
  required double plotWidth,
  required TextStyle style,
  required TextScaler textScaler,
}) {
  if (labels.length < 2) return labels;
  final step = (plotWidth - columnWidth) / (labels.length - 1);
  final labelled = [
    for (var i = 0; i < labels.length; i++)
      if (labels[i].isNotEmpty) i,
  ];
  final boxes = [
    for (final i in labelled)
      () {
        final centre = columnWidth / 2 + i * step;
        final half = axisLabelWidth(labels[i], style, textScaler) / 2;
        return AxisLabelBox(
          left: centre - half,
          right: centre + half,
          gap: _labelGap,
          rank: i == labelled.first ? 1 : 0,
        );
      }(),
  ];
  final kept = {for (final k in clearAxisLabels(boxes)) labelled[k]};
  return [
    for (var i = 0; i < labels.length; i++) kept.contains(i) ? labels[i] : '',
  ];
}
