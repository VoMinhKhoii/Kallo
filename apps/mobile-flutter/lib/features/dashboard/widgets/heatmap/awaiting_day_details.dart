import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../theme/calm_tokens.dart';
import '../../data/logging_day.dart';
import 'awaiting_day_meals.dart';

class AwaitingDayDetails extends StatelessWidget {
  const AwaitingDayDetails({
    super.key,
    required this.calories,
    required this.day,
    required this.onRetry,
  });

  final double? calories;
  final AsyncValue<LoggingDayData> day;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    physics: const ClampingScrollPhysics(),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'logging.feedArea.partialDayNotice.confirmBody'.tr(
            namedArgs: {
              'calories': formatCount(
                (calories ?? 0).round(),
                localeOf(context),
              ),
            },
          ),
          style: dashMeta(color: kInkMuted),
        ),
        AwaitingDayMealsBody(day: day, onRetry: onRetry),
      ],
    ),
  );
}
