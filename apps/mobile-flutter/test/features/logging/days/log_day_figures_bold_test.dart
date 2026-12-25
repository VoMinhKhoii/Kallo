import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/days/log_day_figures.dart';

import '../../../app_fonts.dart';

void main() {
  setUpAll(loadAppFonts);

  // The calories stand in a slot measured from the widest figure. With the
  // system's Bold Text on, the Text paints bold, so the slot has to be
  // measured bold too, or the unit is clipped off the end of every row.
  for (final bold in [false, true]) {
    testWidgets(
      'the calories fit their slot with Bold Text ${bold ? 'on' : 'off'}',
      (tester) async {
        await tester.pumpWidget(
          MediaQuery(
            data: MediaQueryData(boldText: bold),
            child: const Directionality(
              textDirection: TextDirection.ltr,
              child: Center(
                child: SizedBox(
                  width: 440,
                  child: LogDayFigures(
                    name: Text('Today'),
                    grams: {},
                    kcal: '8,888 kcal',
                    widestKcal: '8,888 kcal',
                  ),
                ),
              ),
            ),
          ),
        );
        final kcal = tester.renderObject<RenderParagraph>(
          find.descendant(
            of: find.text('8,888 kcal'),
            matching: find.byType(RichText),
          ),
        );
        expect(
          kcal.size.width,
          greaterThanOrEqualTo(
            kcal.getMaxIntrinsicWidth(double.infinity) - .01,
          ),
        );
      },
    );
  }
}
