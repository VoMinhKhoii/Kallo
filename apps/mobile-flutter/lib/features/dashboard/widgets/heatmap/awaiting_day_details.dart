import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../logging/logic/rounding/rounded_rows.dart' show sumRounded;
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

  int get _calories {
    final meals = day.valueOrNull?.persistedMeals ?? const <PersistedMeal>[];
    if (meals.isEmpty) return (calories ?? 0).round();
    return sumRounded(meals.map((meal) => meal.nutrition.caloriesKcal));
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    physics: const ClampingScrollPhysics(),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'logging.feedArea.partialDayNotice.confirmBody'.tr(
            namedArgs: {'calories': formatCount(_calories, localeOf(context))},
          ),
          style: dashMeta(color: kInkMuted),
        ),
        AwaitingDayMealsBody(day: day, onRetry: onRetry),
      ],
    ),
  );
}
