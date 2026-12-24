import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/regional/regional.dart';
import '../../../../shared/widgets/form/segmented/segmented_strip.dart';

class WeekStartPicker extends StatelessWidget {
  const WeekStartPicker({
    super.key,
    required this.country,
    required this.chosen,
    required this.onChanged,
  });

  final String? country;
  final int? chosen;
  final ValueChanged<int?> onChanged;

  @override
  Widget build(BuildContext context) {
    final byCountry =
        Regional.resolve(context.locale.languageCode, country).weekStart;
    return SegmentedStrip(
      options: [
        for (final day in kWeekStarts)
          OptionStripItem(
            value: '$day',
            label: tr('settings.weekStart.day$day'),
          ),
      ],
      activeIndex: kWeekStarts.indexOf(chosen ?? byCountry),
      onChange: (value) {
        final day = int.parse(value);
        onChanged(day == byCountry ? null : day);
      },
    );
  }
}
