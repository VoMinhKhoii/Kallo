import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/nutrition/widgets/charts/macro_trend_chart.dart';
import 'package:kallo_mobile/models/nutrition/nutrition.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

NutritionDaySeries _weeks(DateTime start, {int count = 13}) =>
    NutritionDaySeries(
      unit: 'week',
      series: [
        NutrientDaySeries(
          metric: 'protein',
          labelKey: 'protein',
          unit: 'g',
          target: null,
          min: null,
          max: null,
          buckets: [
            for (var i = 0; i < count; i++)
              DaySeriesBucket(
                startDate: _iso(start.add(Duration(days: i * 7))),
                endDate: _iso(start.add(Duration(days: i * 7 + 6))),
                value: 120,
                ratioOfTarget: null,
              ),
          ],
        ),
      ],
    );

String _iso(DateTime day) => day.toIso8601String().substring(0, 10);

Widget _host(NutritionDaySeries series, double width, double scale) =>
    EasyLocalization(
      supportedLocales: const [Locale('en')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('en'),
      assetLoader: const FsL10nLoader(),
      child: Builder(
        builder:
            (context) => MaterialApp(
              localizationsDelegates: context.localizationDelegates,
              supportedLocales: context.supportedLocales,
              locale: context.locale,
              home: MediaQuery(
                data: MediaQuery.of(
                  context,
                ).copyWith(textScaler: TextScaler.linear(scale)),
                child: Scaffold(
                  body: Align(
                    alignment: Alignment.topLeft,
                    child: SizedBox(
                      width: width,
                      child: MacroTrendChart(
                        daySeries: series,
                        todayIndex: -1,
                        selectedIndex: null,
                        onSelect: (_) {},
                      ),
                    ),
                  ),
                ),
              ),
            ),
      ),
    );

List<({String text, Rect rect})> _months(WidgetTester tester) {
  final months = RegExp(r'^[A-Z][a-z]{2}$');
  final found = [
    for (final element in find.byType(Text).evaluate())
      if (months.hasMatch((element.widget as Text).data ?? ''))
        (
          text: (element.widget as Text).data!,
          rect: tester.getRect(find.byWidget(element.widget)),
        ),
  ]..sort((a, b) => a.rect.left.compareTo(b.rect.left));
  return found;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  testWidgets('a sliver month gives way to the one that follows it', (
    tester,
  ) async {
    await tester.pumpWidget(_host(_weeks(DateTime.utc(2026, 9, 26)), 306, 1));
    await tester.pumpAndSettle();

    expect(_months(tester).map((m) => m.text), ['Oct', 'Nov', 'Dec']);
  });

  testWidgets('a first month with room beside it keeps its name', (
    tester,
  ) async {
    await tester.pumpWidget(_host(_weeks(DateTime.utc(2026, 2, 2)), 306, 1));
    await tester.pumpAndSettle();

    expect(_months(tester).map((m) => m.text), ['Feb', 'Mar', 'Apr']);
  });

  testWidgets('the newest week keeps its date when some have to go', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(_weeks(DateTime.utc(2026, 11, 25), count: 5), 226, 1.3),
    );
    await tester.pumpAndSettle();

    expect(find.text('Dec 23'), findsOneWidget);
    expect(find.text('Dec 16'), findsNothing);
  });

  for (final (width, scale) in [(256.0, 1.0), (306.0, 1.0), (306.0, 1.3)]) {
    testWidgets(
      'month names never touch in any week of the year, $width at $scale',
      (tester) async {
        for (var week = 0; week < 53; week++) {
          final start = DateTime.utc(2026, 1, 3).add(Duration(days: week * 7));
          await tester.pumpWidget(_host(_weeks(start), width, scale));
          await tester.pumpAndSettle();
          final months = _months(tester);
          expect(months.length, greaterThanOrEqualTo(2), reason: _iso(start));
          for (var i = 1; i < months.length; i++) {
            expect(
              months[i].rect.left - months[i - 1].rect.right,
              greaterThanOrEqualTo(5.5),
              reason:
                  '${months[i - 1].text} ${months[i].text} from ${_iso(start)}',
            );
          }
        }
      },
    );
  }
}
