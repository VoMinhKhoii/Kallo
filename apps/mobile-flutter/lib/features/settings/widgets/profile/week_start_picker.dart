import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/regional/regional.dart';
import '../../../../shared/widgets/form/segmented/segmented_strip.dart';
import '../../../onboarding/logic/onboarding_answers.dart';

class WeekStartPicker extends StatelessWidget {
  const WeekStartPicker({
    super.key,
    required this.answers,
    required this.onChanged,
  });

  final OnboardingAnswers answers;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    final byCountry =
        Regional.resolve(
          context.locale.languageCode,
          answers.countryOfResidence,
        ).weekStart;
    return SegmentedStrip(
      options: [
        for (final day in kWeekStarts)
          OptionStripItem(
            value: '$day',
            label: tr('settings.weekStart.day$day'),
          ),
      ],
      activeIndex: kWeekStarts.indexOf(answers.weekStartsOn ?? byCountry),
      onChange: (value) {
        final day = int.parse(value);
        answers.weekStartsOn = day == byCountry ? null : day;
        onChanged();
      },
    );
  }
}
