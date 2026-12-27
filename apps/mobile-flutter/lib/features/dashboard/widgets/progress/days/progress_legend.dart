import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/progress/day_span.dart';
import '../../../logic/progress/progress_day.dart';
import '../page/progress_metrics.dart';

Color colorOfMark(DayMark mark) => switch (mark) {
  DayMark.onTarget => KalloColors.heatmapOnTarget,
  DayMark.under => KalloColors.heatmapUnder,
  DayMark.over => KalloColors.heatmapFar,
};

class ProgressLegend extends StatelessWidget {
  const ProgressLegend({
    super.key,
    required this.view,
    required this.group,
    required this.pickedMark,
    required this.onGroup,
  });

  final ProgressView view;
  final DayMark? group;
  final DayMark? pickedMark;
  final ValueChanged<DayMark> onGroup;

  static const double _reach = 4;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: ProgressMetrics.of(context).legend,
    child: Transform.translate(
      offset: const Offset(-_reach, 0),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: 10,
          children: [for (final mark in DayMark.values) _key(mark)],
        ),
      ),
    ),
  );

  Widget _key(DayMark mark) {
    final lit = group == mark || pickedMark == mark;
    final dimmed = group != null && !lit;
    final squares = view == ProgressView.ninetyDays;
    final size = !squares && mark == DayMark.over ? 6.0 : 13.0;
    return Semantics(
      button: true,
      selected: group == mark,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onGroup(mark),
        child: AnimatedOpacity(
          opacity: dimmed ? 0.4 : 1,
          duration: KalloMotion.quick,
          child: Container(
            constraints: const BoxConstraints(minHeight: KalloIcons.hit),
            padding: const EdgeInsets.symmetric(horizontal: _reach),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              spacing: 6,
              children: [
                DecoratedBox(
                  decoration: BoxDecoration(
                    color:
                        dimmed ? KalloColors.heatmapEmpty : colorOfMark(mark),
                    borderRadius: BorderRadius.circular(squares ? 4 : 7),
                  ),
                  child: SizedBox.square(dimension: size),
                ),
                Text(
                  tr('dashboard.progressView.marks.${mark.name}'),
                  style: dashMeta(color: lit ? kInk : kInkMuted),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
