import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/days/log_day_row.dart';

import '../../../app_fonts.dart';

void main() {
  setUpAll(loadAppFonts);

  for (final (language, date, label) in [
    ('en', '2026-12-23', 'Wed 23'),
    ('en', '2025-12-29', 'Mon 29'),
    ('vi', '2026-12-25', 'T6 25'),
  ]) {
    testWidgets('$label is whole in the one-line row', (tester) async {
      await tester.pumpWidget(
        Localizations(
          locale: Locale(language),
          delegates: const [DefaultWidgetsLocalizations.delegate],
          child: MediaQuery(
            data: const MediaQueryData(),
            child: Center(
              child: SizedBox(
                width: 440,
                child: LogDayRow(
                  date: date,
                  today: '2026-12-31',
                  totals: null,
                  fallbackKcal: 1484,
                  selected: false,
                  onTap: () {},
                ),
              ),
            ),
          ),
        ),
      );
      final name = tester.renderObject<RenderParagraph>(
        find.descendant(of: find.text(label), matching: find.byType(RichText)),
      );
      expect(name.didExceedMaxLines, isFalse);
      expect(
        name.getMaxIntrinsicWidth(double.infinity),
        lessThanOrEqualTo(name.constraints.maxWidth),
      );
    });
  }
}
