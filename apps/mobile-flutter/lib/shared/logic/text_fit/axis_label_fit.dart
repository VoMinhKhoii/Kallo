library;

import 'package:flutter/painting.dart';

class AxisLabelBox {
  const AxisLabelBox({
    required this.left,
    required this.right,
    required this.gap,
    this.rank = 0,
  });

  final double left;
  final double right;
  final double gap;
  final int rank;

  bool isClearOf(AxisLabelBox other) {
    final clearance = gap > other.gap ? gap : other.gap;
    return right + clearance <= other.left || other.right + clearance <= left;
  }
}

Set<int> clearAxisLabels(List<AxisLabelBox> boxes) {
  final order = [for (var i = 0; i < boxes.length; i++) i]..sort((a, b) {
    final byRank = boxes[a].rank.compareTo(boxes[b].rank);
    return byRank != 0 ? byRank : a.compareTo(b);
  });
  final kept = <int>{};
  for (final i in order) {
    if (kept.every((k) => boxes[i].isClearOf(boxes[k]))) kept.add(i);
  }
  return kept;
}

double axisLabelWidth(String text, TextStyle style, TextScaler textScaler) {
  final painter = TextPainter(
    text: TextSpan(text: text, style: style),
    textDirection: TextDirection.ltr,
    textScaler: textScaler,
    maxLines: 1,
  )..layout();
  final width = painter.width;
  painter.dispose();
  return width;
}
