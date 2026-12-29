library;

class AxisLabelBox {
  const AxisLabelBox({
    required this.left,
    required this.right,
    required this.gap,
    required this.yieldRank,
  });

  final double left;
  final double right;
  final double gap;
  final int yieldRank;

  bool isClearOf(AxisLabelBox other) {
    final clearance = gap > other.gap ? gap : other.gap;
    return right + clearance <= other.left || other.right + clearance <= left;
  }
}

Set<int> clearAxisLabels(Iterable<int> keys, AxisLabelBox Function(int) boxOf) {
  final boxes = {for (final key in keys) key: boxOf(key)};
  final order = [...keys]..sort((a, b) {
    final byRank = boxes[a]!.yieldRank.compareTo(boxes[b]!.yieldRank);
    return byRank != 0 ? byRank : a.compareTo(b);
  });
  final kept = <int>{};
  for (final key in order) {
    if (kept.every((k) => boxes[key]!.isClearOf(boxes[k]!))) kept.add(key);
  }
  return kept;
}
