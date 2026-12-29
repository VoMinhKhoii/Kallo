import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/nutrition/widgets/scope/counted_days_row.dart';
import 'package:kallo_mobile/features/nutrition/widgets/summary/day_summary.dart';
import 'package:kallo_mobile/models/nutrition/nutrition.dart';
import 'package:kallo_mobile/models/trend.dart';
import 'package:kallo_mobile/shared/widgets/badges/trend_badge.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';

import '../../l10n_test_loader.dart';

/// Wraps a widget in the minimal localization + Material scaffolding the
/// `DaySummary` needs. It takes plain data params, so no ProviderScope/Supabase.
Widget _wrap(Widget child) => EasyLocalization(
  supportedLocales: const [Locale('en'), Locale('vi')],
  path: 'assets/l10n',
  fallbackLocale: const Locale('en'),
  assetLoader: const FsL10nLoader(),
  child: Builder(
    builder:
        (context) => MaterialApp(
          localizationsDelegates: context.localizationDelegates,
          supportedLocales: context.supportedLocales,
          locale: context.locale,
          home: Scaffold(body: child),
        ),
  ),
);

CalorieAverages _averages({
  double? complete = 2110,
  double? all = 1990,
  int completeDays = 5,
  int allDays = 7,
}) => CalorieAverages(
  all: CalorieScopeAverage(averagePerDay: all, days: allDays),
  complete: CalorieScopeAverage(averagePerDay: complete, days: completeDays),
);

const _nothing = CalorieAverages(
  all: CalorieScopeAverage(averagePerDay: null, days: 0),
  complete: CalorieScopeAverage(averagePerDay: null, days: 0),
);

MacroPattern _calories(double average, {double? target}) => MacroPattern(
  key: 'calories',
  labelKey: 'nutrition.macros.calories',
  averagePerDay: average,
  target: target,
  unit: 'kcal',
  consistencyPct: null,
  nutrientType: NutrientType.range,
);

DaySummary _daySummary({
  NutritionDayScope scope = NutritionDayScope.complete,
  CalorieAverages? averages,
  CalorieAverages previous = _nothing,
  List<MacroPattern> macros = const [],
  ValueChanged<NutritionDayScope>? onScopeChange,
  int daysInRange = 7,
  int? selectedIndex,
  bool isEmpty = false,
}) => DaySummary(
  macros: macros,
  resolvedRange: '7d',
  daySeries: const NutritionDaySeries(unit: 'day', series: []),
  calorieAverages: averages ?? _averages(),
  previousCalorieAverages: previous,
  daysInRange: daysInRange,
  scope: scope,
  onScopeChange: onScopeChange ?? (_) {},
  dateSpan: 'Aug 10 – 16',
  todayIndex: -1,
  selectedIndex: selectedIndex,
  onSelect: (_) {},
  isEmpty: isEmpty,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    // EasyLocalization.ensureInitialized reads SharedPreferences; stub the
    // platform channel so it resolves in the test's fake-async zone.
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  Future<void> pump(WidgetTester tester, Widget child) async {
    await tester.pumpWidget(_wrap(child));
    await tester.pumpAndSettle();
  }

  testWidgets('shows the figure, its dates and the days it counts', (
    tester,
  ) async {
    await pump(tester, _daySummary());
    expect(find.text('2,110'), findsOneWidget);
    expect(find.text('kcal'), findsOneWidget);
    expect(find.text('Aug 10 – 16'), findsOneWidget);
    expect(find.text('5 of 7 days counted'), findsOneWidget);
    expect(
      find.text('Days with at least 85% of your calorie target'),
      findsOneWidget,
    );
  });

  testWidgets('the row opens a menu that switches the days', (tester) async {
    NutritionDayScope? picked;
    await pump(tester, _daySummary(onScopeChange: (scope) => picked = scope));
    await tester.tap(find.text('5 of 7 days counted'));
    await tester.pumpAndSettle();
    final rows = tester.widgetList<ListRow>(
      find.descendant(
        of: find.byType(KalloMenuSurface),
        matching: find.byType(ListRow),
      ),
    );
    expect(rows.map((r) => r.label), ['Complete days', 'All logged days']);
    expect(find.byIcon(LucideIcons.check300), findsOneWidget);
    await tester.tap(find.text('Complete days'));
    await tester.pumpAndSettle();
    expect(picked, isNull);

    await tester.tap(find.text('5 of 7 days counted'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pumpAndSettle();
    expect(picked, NutritionDayScope.all);
  });

  testWidgets('all logged days says partial days are in', (tester) async {
    await pump(tester, _daySummary(scope: NutritionDayScope.all));
    expect(find.text('1,990'), findsOneWidget);
    expect(find.text('7 of 7 days counted'), findsOneWidget);
    expect(find.text('Includes days you logged in part'), findsOneWidget);
  });

  testWidgets('with no complete day the row says why and names the way out', (
    tester,
  ) async {
    await pump(
      tester,
      _daySummary(averages: _averages(complete: null, completeDays: 0)),
    );
    expect(find.text('—'), findsOneWidget);
    expect(find.text('0 of 7 days counted'), findsOneWidget);
    expect(
      find.text(
        'No day reached 85% of your calorie target. '
        'Choose “All logged days” to see them.',
      ),
      findsOneWidget,
    );
  });

  testWidgets('one day in range reads as one day', (tester) async {
    await pump(
      tester,
      _daySummary(averages: _averages(completeDays: 1), daysInRange: 1),
    );
    expect(find.text('1 of 1 day counted'), findsOneWidget);
  });

  testWidgets('an empty range has no days to choose between', (tester) async {
    await pump(tester, _daySummary(averages: _nothing, isEmpty: true));
    expect(find.text('—'), findsOneWidget);
    expect(find.byType(CountedDaysRow), findsNothing);
  });

  group('the change', () {
    TrendBadge badge(WidgetTester tester) =>
        tester.widget(find.byType(TrendBadge));

    testWidgets('reads in red when someone under target eats even less', (
      tester,
    ) async {
      await pump(
        tester,
        _daySummary(
          averages: _averages(complete: 1500),
          previous: _averages(complete: 1800),
          macros: [_calories(1500, target: 2000)],
        ),
      );
      expect(badge(tester).tone, TrendTone.bad);
      expect(find.text('300 kcal'), findsOneWidget);
      expect(
        badge(tester).label,
        '300 kcal less than the period before, further from your target',
      );
    });

    testWidgets('leaves while one column is picked', (tester) async {
      await pump(
        tester,
        _daySummary(
          previous: _averages(complete: 2220),
          macros: [_calories(2160, target: 1961)],
          selectedIndex: 3,
        ),
      );
      expect(find.byType(TrendBadge), findsNothing);
      expect(find.text('2,160'), findsOneWidget);
      expect(find.byType(CountedDaysRow), findsOneWidget);
    });
  });
}
