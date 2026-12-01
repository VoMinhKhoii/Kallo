/// Axis maths for the dashboard weight chart ([WeightChartCanvas]).
///
/// Pure: no widgets, no providers — just the Y domain and the x tick labels,
/// so both can be reasoned about (and eyeballed) without a chart on screen.
library;

import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/painting.dart';

import '../../../theme/text_metrics.dart';

/// A tight, uniform, round-number Y axis fitted to [values].
///
/// The series is padded *before* the bounds are snapped, so it lands roughly
/// mid-band with headroom above and below. That matters: the newest point is
/// drawn with a 9px halo and the plot is clipped (`FlClipData.all`), so a
/// series sitting exactly on `maxY` gets its emphasis dot sliced in half.
/// Widening happens in whole steps, which keeps the gridline interval and the
/// left gutter labels on round numbers.
///
/// Deliberately more generous than the web chart's axis (which has no clipped
/// halo to protect); both still bucket on the same round-number steps.
({double min, double max, double step}) niceYAxis(List<double> values) {
  // No series, no domain — `reduce` below would throw on an empty list. The
  // chart guards the empty case before it paints, but this is a public pure
  // function that exists to be called (and tested) on its own, so it answers
  // for itself: the same band a single point at zero would get.
  if (values.isEmpty) return niceYAxis(const [0]);
  final rawMin = values.reduce(math.min);
  final rawMax = values.reduce(math.max);
  final rawSpan = math.max(rawMax - rawMin, 0.5);
  // Pick the step from the *padded* span so the extra headroom doesn't double
  // the gridline count on a wide series.
  final paddedSpan = rawSpan * 1.5;
  final step =
      paddedSpan <= 2
          ? 0.5
          : paddedSpan <= 5
          ? 1.0
          : paddedSpan <= 12
          ? 2.0
          : 5.0;
  final pad = math.max((paddedSpan - rawSpan) / 2, step);
  var min = ((rawMin - pad) / step).floorToDouble() * step;
  var max = ((rawMax + pad) / step).ceilToDouble() * step;
  // Floor of three steps: a flat or two-point series still reads as a band
  // rather than a line pinned to an edge.
  while (max - min < step * 3 - 1e-9) {
    min -= step;
    max += step;
  }
  return (min: min, max: max, step: step);
}

/// `YYYY-MM-DD` at UTC midnight, so a day difference is never 23 or 25 hours.
DateTime? _utcDay(String iso) {
  final parsed = DateTime.tryParse(iso);
  return parsed == null
      ? null
      : DateTime.utc(parsed.year, parsed.month, parsed.day);
}

/// Calendar-day offsets of each logged date from the first one — the chart's x
/// values.
///
/// Plotting by offset rather than by list position is what makes a gap in
/// logging read as a gap: three readings on the 1st, the 12th and the 23rd sit
/// where they fall instead of being spread evenly across the plot. Falls back
/// to positions when the server sent no dates (see
/// `WeightSummaryData.weightDates`), which is the older behaviour rather than
/// no chart.
List<int> weightDayOffsets(List<String> dates, int count) {
  final positions = [for (var i = 0; i < count; i++) i];
  if (dates.length != count || count == 0) return positions;
  final days = [for (final iso in dates) _utcDay(iso)];
  // All or nothing, and only for a series that actually runs forwards.
  // Falling back per-element would mix day offsets with list positions in one
  // list; an out-of-order series gives negative offsets. Either way the x
  // values stop being monotonic, which draws a silently wrong chart — the
  // newest reading outside the plot, an older one labelled "Now" — rather than
  // a degraded one. Matches the web `toDayOffsets`.
  if (days.any((day) => day == null)) return positions;
  final first = days.first!;
  final offsets = [for (final day in days) day!.difference(first).inDays];
  for (var i = 1; i < offsets.length; i++) {
    if (offsets[i] < offsets[i - 1]) return positions;
  }
  return offsets;
}

/// How far a reading's dot reaches from its centre: the 4pt dot and half of
/// its 2pt card-coloured ring (`weight_chart_series.dart`).
const double kWeightDotReach = 5;

/// How far the newest reading's halo reaches (`TodayDotPainter`).
const double kWeightTodayReach = 9;

/// The chart's x domain.
///
/// One point: centred. The lone spot sits at x = 0, so a 0…1 domain pinned
/// it (and its tick label) against the plot's left edge with the label's own
/// width hanging outside; a symmetric −0.5…0.5 puts both in the middle. The
/// "today" VerticalLine at the last offset (= 0) stays inside it.
///
/// Otherwise the first reading (day 0) to [last], widened so the first dot
/// and, where [endReach] asks for it, the newest one's halo are whole inside
/// [plotWidth]. The plot clips at its edges, and cut the first dot in half.
({double min, double max}) weightXDomain({
  required bool single,
  required double last,
  required double plotWidth,
  required double endReach,
}) {
  if (single) return (min: -0.5, max: 0.5);
  final inner = plotWidth - kWeightDotReach - endReach;
  if (last <= 0 || inner <= 0) return (min: 0, max: last);
  final perPoint = last / inner;
  return (min: -kWeightDotReach * perPoint, max: last + endReach * perPoint);
}

/// Short numeric x tick labels keyed by DAY OFFSET — e.g. `6/7` … `Now`.
///
/// [dates] are the `YYYY-MM-DD` strings parallel to the plotted weights; when
/// they are missing (older server, see `WeightSummaryData.weightDates`) the
/// labels degrade to just "Start" and "Now" rather than inventing week
/// numbers. Ticks are dropped — never overlapped — until the widest label
/// fits [plotWidth] at every remaining tick, and then any date tick whose
/// drawn box would still touch a neighbour or the "Now" label is dropped too
/// (see [_dropColliding]).
///
/// [domainEnd] is the x value at the plot's RIGHT edge: past the last offset
/// when the chart draws a forecast tail, the last offset itself otherwise.
/// [domainStart] is the one at its LEFT edge ([weightXDomain]).
Map<int, String> weightXTickLabels({
  required int pointCount,
  required List<int> offsets,
  required List<String> dates,
  required String locale,
  required double plotWidth,
  required TextStyle style,
  required TextScaler textScaler,
  double domainStart = 0,
  double? domainEnd,
}) {
  if (pointCount <= 0) return const {};

  final hasDates = dates.length == pointCount;
  final lastIndex = pointCount - 1;

  // Numeric day/month, every locale. `DateFormat.MMMd` renders Vietnamese as
  // "6 thg 7" — three tokens for one tick, which both reads badly and eats the
  // width four ticks need. "6/7" is unambiguous at a glance and the same size
  // in every language.
  final format = DateFormat('d/M', locale);

  final span = offsets[lastIndex];
  final firstDay = hasDates ? _utcDay(dates.first) : null;

  // Ticks are spaced evenly across the DAY SPAN, not across the list of
  // readings — which is exactly what [fits] assumes when it divides the plot
  // by the tick count. Keying them to the readings instead put four weigh-ins
  // on the 28th, 29th, 30th and the 19th under three labels sharing 23px.
  // A tick therefore names a date, which may be a day with no reading; the
  // dots carry where the readings are. Mirrors the web `buildXTicks`.
  Map<int, String> labelsFor(int wanted) {
    final labels = <int, String>{};
    for (var i = 0; i < wanted; i++) {
      final key = (span * i / (wanted - 1)).round();
      if (labels.containsKey(key)) continue;
      if (key == span) {
        labels[key] = tr('dashboard.now');
      } else if (firstDay == null) {
        if (key == 0) labels[key] = tr('dashboard.start');
      } else {
        labels[key] = format.format(firstDay.add(Duration(days: key)));
      }
    }
    return labels;
  }

  bool fits(Map<int, String> labels) {
    final widest = labels.values
        .map((label) => _measure(label, style, textScaler))
        .reduce(math.max);
    // 6px of breathing room between neighbouring labels.
    return (widest + 6) * labels.length <= plotWidth;
  }

  // One logged weight: that day IS the axis, so label it with its own date
  // rather than the placeholder "Start" — which named a range the chart does
  // not have. Falling back to "Now" keeps the single tick meaningful on an
  // older server that sends no dates. It runs the same width guard as every
  // other tick count: a label the plot cannot hold is dropped, not clipped.
  if (pointCount == 1) {
    final parsed = hasDates ? DateTime.tryParse(dates[0]) : null;
    final labels = {
      offsets[0]: parsed != null ? format.format(parsed) : tr('dashboard.now'),
    };
    return fits(labels) ? labels : const {};
  }

  Map<int, String> placed(Map<int, String> labels) => _dropColliding(
    labels,
    domainStart: domainStart,
    domainEnd: domainEnd ?? span.toDouble(),
    plotWidth: plotWidth,
    style: style,
    textScaler: textScaler,
  );

  // Without dates there is nothing to tick but the two ends.
  if (!hasDates) {
    final ends = labelsFor(2);
    return ends.length >= 2 ? placed(ends) : {span: tr('dashboard.now')};
  }

  // Aim for 5, thin only when the labels genuinely will not fit.
  for (var wanted = 5; wanted >= 2; wanted--) {
    final labels = labelsFor(wanted);
    if (labels.length < 2) continue;
    if (fits(labels) || labels.length == 2) return placed(labels);
  }
  return {span: tr('dashboard.now')};
}

/// Drops each tick whose label box, as the date row will actually draw it,
/// comes within [kWeightAxisGap] of the kept tick before it or of the LAST
/// tick ("Now"), which is never dropped or moved.
///
/// The width check in [weightXTickLabels] cannot see this. It budgets an equal
/// slot per label, but the drawn boxes are not evenly spaced:
/// - `SideTitleWidget.fitInside` pulls an edge label that would overhang the
///   plot back inside it, [kWeightDateEdgeInset] from the edge — so "Now" sits
///   wholly LEFT of its tick instead of centred on it;
/// - ticks land on whole days, so five ticks over six days put the last two
///   one day apart — a sixth of the plot, not the fifth the slot assumed;
/// - a forecast tail extends the x domain past the last reading, packing every
///   tick into the left ~80% of the plot.
/// Seen on device as "16/9Hiện tại".
///
/// A date label pulled off its own date keeps [kWeightPulledTickGap] from
/// its neighbour, and of the two it is the one that goes: the first tick,
/// pulled in from the plot's left edge, used to stand 7pt from the second.
Map<int, String> _dropColliding(
  Map<int, String> labels, {
  required double domainStart,
  required double domainEnd,
  required double plotWidth,
  required TextStyle style,
  required TextScaler textScaler,
}) {
  final keys = labels.keys.toList()..sort();
  final domain = domainEnd - domainStart;
  // Centred on its tick unless that overhangs the plot's nearer edge, in which
  // case it is pulled in to [kWeightDateEdgeInset] from that edge — fl_chart's
  // `calcFitInsideOffset`, which the date row's `fitInside` applies.
  ({double left, double right, bool pulled}) box(int key) {
    final width = _measure(labels[key]!, style, textScaler);
    final centre = domain > 0 ? (key - domainStart) / domain * plotWidth : 0.0;
    var left = centre - width / 2;
    final centred = left;
    if (centre < plotWidth / 2) {
      if (left < 0) left = kWeightDateEdgeInset;
    } else if (left + width > plotWidth) {
      left = plotWidth - kWeightDateEdgeInset - width;
    }
    return (left: left, right: left + width, pulled: left != centred);
  }

  final now = box(keys.last);
  final kept = <int, String>{};
  ({double left, double right, bool pulled})? previous;
  for (final key in keys.take(keys.length - 1)) {
    final tick = box(key);
    if (tick.right + kWeightAxisGap > now.left) continue;
    final last = previous;
    if (last != null) {
      final gap =
          last.pulled || tick.pulled ? kWeightPulledTickGap : kWeightAxisGap;
      if (tick.left < last.right + gap) {
        if (!last.pulled || tick.pulled) continue;
        kept.remove(kept.keys.last);
      }
    }
    kept[key] = labels[key]!;
    previous = tick;
  }
  kept[keys.last] = labels[keys.last]!;
  return kept;
}

/// The least clear space beside a date label pulled off its own date. Nearer
/// than this, two dates read as one run of figures and the pulled one seems
/// to name its neighbour's day.
const double kWeightPulledTickGap = 24;

/// How far `fitInside` keeps an edge date label from the plot's edge. Passed to
/// the date row explicitly (fl_chart's own default is also 6) so the collision
/// pass above models the same number the row draws with.
const double kWeightDateEdgeInset = 6;

/// Between a Y bound label and the plot it scales — the same breathing room
/// the x tick thinning keeps between neighbouring date labels.
const double kWeightAxisGap = 6;

/// The width the Y axis needs on the LEFT: the wider of the domain's two bound
/// labels, plus [kWeightAxisGap].
///
/// Reserved rather than overlaid. The bounds used to sit against the RIGHT
/// edge precisely so they would not land on the line, which is drawn from the
/// left — but a Y axis on the right is not where a reader looks for it, and
/// that trade was the wrong way round. The plot gives up the width instead.
double weightYAxisGutter(
  String maxLabel,
  String minLabel,
  TextStyle style,
  TextScaler textScaler,
) =>
    math.max(
      _measure(maxLabel, style, textScaler),
      _measure(minLabel, style, textScaler),
    ) +
    kWeightAxisGap;

/// One Y bound, at the precision the domain's [step] warrants.
String weightBoundLabel(double value, double step) =>
    step >= 1 ? value.toStringAsFixed(0) : value.toStringAsFixed(1);

double _measure(String text, TextStyle style, TextScaler textScaler) {
  final painter = TextPainter(
    text: TextSpan(text: text, style: style),
    // `dart:ui`'s TextDirection — easy_localization re-exports intl's
    // same-named enum, which does not have `ltr`.
    textDirection: ui.TextDirection.ltr,
    textScaler: textScaler,
    maxLines: 1,
  )..layout();
  final width = painter.width;
  painter.dispose();
  return width;
}

/// Floor for the date row: the ticks' lead plus a 12pt line box. It is a FLOOR
/// only — [weightDateAxisHeight] measures the real one, because this constant
/// was sized for the retired 12pt meta tier and silently clipped the current
/// 14 × 1.25 line box (and every scaled-up variant of it).
const double _minDateAxisHeight = 22;

/// Between a tick label and the plot above it. fl_chart's own default is 8,
/// which pushed the row past the artboard's date band.
const double kWeightDateTickLead = 4;

/// The height the date row needs for [style] at [scaler]: the label's own line
/// box plus its lead, never below [_minDateAxisHeight].
double weightDateAxisHeight(TextStyle style, TextScaler scaler) => math.max(
  _minDateAxisHeight,
  kWeightDateTickLead + lineBoxHeight(style, scaler),
);
