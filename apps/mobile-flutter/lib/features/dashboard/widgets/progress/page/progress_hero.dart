import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../../../theme/text_metrics.dart';
import 'progress_metrics.dart';

class ProgressHero extends StatelessWidget {
  const ProgressHero({
    super.key,
    required this.figure,
    required this.unit,
    this.date,
    this.trailing,
  });

  static const String noFigure = '–';

  static const double unitGap = 6;

  final String figure;
  final String unit;
  final String? date;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final metrics = ProgressMetrics.of(context);
    return SizedBox(
      height: metrics.hero,
      child: MergeSemantics(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final width = constraints.maxWidth;
            final aside = date == null ? trailing : _date();
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.bottomLeft,
                    child: _figure(),
                  ),
                ),
                if (aside != null) ...[
                  const SizedBox(width: KalloSpacing.sp3),
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: width * _asideShare),
                    child: FittedBox(fit: BoxFit.scaleDown, child: aside),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _figure() => Row(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.baseline,
    textBaseline: TextBaseline.alphabetic,
    children: [
      Text(figure, maxLines: 1, style: dashHero()),
      const SizedBox(width: unitGap),
      Text(unit, maxLines: 1, style: dashBody()),
    ],
  );

  Widget _date() => Padding(
    padding: const EdgeInsets.only(top: 3),
    child: Text(date!, maxLines: 1, style: dashMeta()),
  );
}

typedef HeroFigure = ({String figure, String unit});

String pickedDateLabel(
  BuildContext context,
  DateTime day, {
  required double width,
  required List<HeroFigure> beside,
}) {
  final scaler = MediaQuery.textScalerOf(context);
  double widthOf(String text, TextStyle style) =>
      lineTextWidth(text, paintedTextStyle(context, style), scaler);
  final figures = [
    for (final hero in beside)
      widthOf(hero.figure, dashHero()) +
          ProgressHero.unitGap +
          widthOf(hero.unit, dashBody()),
  ];
  final room = width - figures.reduce(math.max) - KalloSpacing.sp3;
  final full = context.regional.fullDay(day);
  return widthOf(full, dashMeta()) <= math.min(room, width * _asideShare)
      ? full
      : context.regional.day(day);
}

const double _asideShare = 0.6;
