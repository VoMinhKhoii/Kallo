import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/nutrition/providers/nutrition_overview_provider.dart';
import 'package:kallo_mobile/features/nutrition/screens/nutrition_screen.dart';
import 'package:kallo_mobile/features/nutrition/widgets/scope/counted_days_row.dart';
import 'package:kallo_mobile/features/nutrition/widgets/states/inline_error.dart';
import 'package:kallo_mobile/features/nutrition/widgets/summary/day_summary.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/features/nutrition/widgets/states/nutrition_skeleton.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/theme/calm_tokens.dart';

import '../../../l10n_test_loader.dart';

class _Api extends ApiClient {
  Future<Map<String, dynamic>> Function() overview =
      () async => throw StateError('unset');
  var overviewCalls = 0;
  final paths = <String>[];

  @override
  Future<T> get<T>(String path) async {
    paths.add(path);
    if (!path.startsWith('/api/v1/nutrition/overview')) {
      throw StateError('not under test');
    }
    overviewCalls += 1;
    return await overview() as T;
  }
}

Map<String, dynamic> _overview(
  int loggedDays, {
  List<Object> series = const [],
}) => {
  'requestedRange': '7d',
  'resolvedRange': '7d',
  'bucketTimezone': 'UTC',
  'loggedDays': loggedDays,
  'completeDays': loggedDays,
  'partialDays': 0,
  'loggedDaysLast30': loggedDays,
  'trendStatus': 'ok',
  'period': {'startDate': '2026-08-01', 'endDate': '2026-08-07'},
  'summary': {
    'mostConsistent': [],
    'needsAttention': [],
    'limitedDataCount': 0,
    'macroConsistency': {'averageConsistencyPct': 0, 'weakestMacro': null},
  },
  'calorieAverages': {
    'all': {'days': loggedDays},
    'complete': {'days': loggedDays},
  },
  'macros': [],
  'micronutrients': [],
  'spotlight': [],
  'steady': [],
  'moreNutrients': [],
  'educationCards': [],
  'daySeries': {'unit': 'day', 'series': series},
};

Future<ProviderContainer> _pump(
  WidgetTester tester,
  _Api api,
  String userId, {
  ValueListenable<int>? weekStart,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = const Size(390, 844);
  addTearDown(tester.view.reset);
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      currentSessionProvider.overrideWithValue(
        Session(
          accessToken: 'token',
          tokenType: 'bearer',
          user: User(
            id: userId,
            appMetadata: const {},
            userMetadata: const {},
            aud: 'authenticated',
            createdAt: '2026-07-28T00:00:00.000Z',
          ),
        ),
      ),
    ],
  );
  addTearDown(container.dispose);
  await tester.pumpWidget(
    EasyLocalization(
      supportedLocales: const [Locale('en')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('en'),
      assetLoader: const FsL10nLoader(),
      child: Builder(
        builder:
            (context) => UncontrolledProviderScope(
              container: container,
              child: MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home:
                    weekStart == null
                        ? const NutritionScreen()
                        : ValueListenableBuilder(
                          valueListenable: weekStart,
                          builder:
                              (_, day, child) => RegionalScope(
                                country: null,
                                weekStartsOn: day,
                                child: child!,
                              ),
                          child: const NutritionScreen(),
                        ),
              ),
            ),
      ),
    ),
  );
  await tester.runAsync(() async {
    await Future<void>.delayed(const Duration(milliseconds: 100));
  });
  await tester.pumpAndSettle();
  return container;
}

NutritionOverviewArg _arg(String userId) => (
  userId: userId,
  range: NutritionRangeInput.auto,
  scope: NutritionDayScope.complete,
  weekStart: 1,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('a failed refresh keeps the overview and shows one toast, '
      'with no inline warning', (tester) async {
    final api = _Api()..overview = () async => _overview(1);
    final container = await _pump(tester, api, 'screen-cached');
    expect(find.byType(DaySummary), findsOneWidget);

    api.overview = () async => throw StateError('offline');
    final notifier = container.read(
      nutritionOverviewProvider(_arg('screen-cached')).notifier,
    );
    await notifier.refetch();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.byType(DaySummary), findsOneWidget);
    expect(find.byType(TopToastPill), findsOneWidget);
    expect(find.text('Couldn’t update this overview.'), findsOneWidget);
    expect(find.byType(InlineError), findsNothing);
    expect(find.text('Try again'), findsNothing);
    expect(find.textContaining('nutrition.errors'), findsNothing);

    await notifier.refetch();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(TopToastPill), findsOneWidget);

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.byType(TopToastPill), findsNothing);
    expect(find.byType(DaySummary), findsOneWidget);

    api.overview = () async => _overview(2);
    await notifier.refetch();
    await tester.pumpAndSettle();
    expect(find.byType(DaySummary), findsOneWidget);
    expect(find.byType(TopToastPill), findsNothing);
  });

  testWidgets('a new first day of the week drops the picked day', (
    tester,
  ) async {
    final api =
        _Api()
          ..overview =
              () async => _overview(
                1,
                series: [
                  {
                    'metric': 'calories',
                    'labelKey': 'calories',
                    'unit': 'kcal',
                    'buckets': [
                      {
                        'startDate': '2026-08-03',
                        'endDate': '2026-08-03',
                        'value': 1500,
                      },
                    ],
                  },
                ],
              );
    final weekStart = ValueNotifier(1);
    addTearDown(weekStart.dispose);
    await _pump(tester, api, 'screen-week-start', weekStart: weekStart);
    DaySummary summary() => tester.widget(find.byType(DaySummary));

    summary().onSelect(0);
    await tester.pumpAndSettle();
    expect(summary().selectedIndex, 0);

    weekStart.value = 0;
    await tester.pumpAndSettle();
    expect(summary().selectedIndex, isNull);
  });

  testWidgets('a hard failure keeps the sloth on the canvas, with no summary '
      'or toast, and retries in place', (tester) async {
    final api = _Api()..overview = () async => throw StateError('offline');
    await _pump(tester, api, 'screen-hard');

    expect(find.byType(InlineError), findsOneWidget);
    expect(find.text('Try loading this date range again.'), findsOneWidget);
    expect(find.byType(DaySummary), findsNothing);
    expect(find.byType(TopToastPill), findsNothing);
    expect(find.textContaining('nutrition.errors'), findsNothing);
    expect(
      find.descendant(
        of: find.byType(InlineError),
        matching: find.byWidgetPredicate(
          (w) =>
              w is Container &&
              w.decoration is BoxDecoration &&
              (w.decoration! as BoxDecoration).color == kCardSurface,
        ),
      ),
      findsNothing,
    );

    final held = Completer<Map<String, dynamic>>();
    api.overview = () => held.future;
    final calls = api.overviewCalls;
    await tester.tap(find.text('Retry overview'));
    await tester.pump();
    expect(api.overviewCalls, calls + 1);
    expect(find.byType(InlineError), findsOneWidget);
    expect(find.byType(NutritionSkeleton), findsNothing);
    expect(
      tester.widget<KalloButton>(find.byType(KalloButton)).loading,
      isTrue,
    );

    held.complete(_overview(2));
    await tester.pumpAndSettle();
    expect(find.byType(InlineError), findsNothing);
    expect(find.byType(DaySummary), findsOneWidget);
    expect(find.byType(TopToastPill), findsNothing);
  });

  testWidgets('a range that fails to load can be switched back', (
    tester,
  ) async {
    final api = _Api()..overview = () async => _overview(3);
    await _pump(tester, api, 'screen-range');
    Future<void> pick(String from, String to) async {
      await tester.tap(find.text(from));
      await tester.pumpAndSettle();
      await tester.tap(find.text(to));
      await tester.pumpAndSettle();
    }

    api.overview = () async => throw StateError('offline');
    await pick('7 days', '30 days');
    expect(find.byType(InlineError), findsOneWidget);
    expect(find.text('30 days'), findsOneWidget);

    await pick('30 days', '7 days');
    expect(find.byType(InlineError), findsNothing);
    expect(find.byType(DaySummary), findsOneWidget);
  });

  testWidgets('days that fail to load go back to the ones that did', (
    tester,
  ) async {
    final api = _Api()..overview = () async => _overview(3);
    final container = await _pump(tester, api, 'screen-days');
    api.overview = () async => throw StateError('offline');
    await tester.tap(find.byType(CountedDaysRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(api.paths.last, contains('days=all'));
    expect(find.byType(InlineError), findsNothing);
    expect(find.byType(TopToastPill), findsOneWidget);
    expect(
      tester.widget<DaySummary>(find.byType(DaySummary)).scope,
      NutritionDayScope.complete,
    );
    await tester.pumpAndSettle(const Duration(seconds: 3));

    api.overview = () async => _overview(3);
    await tester.tap(find.byType(CountedDaysRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pumpAndSettle();
    NutritionDayScope scope() =>
        tester.widget<DaySummary>(find.byType(DaySummary)).scope;
    expect(scope(), NutritionDayScope.all);
    expect(find.byType(InlineError), findsNothing);

    api.overview = () async => throw StateError('offline');
    await container
        .read(
          nutritionOverviewProvider((
            userId: 'screen-days',
            range: NutritionRangeInput.auto,
            scope: NutritionDayScope.all,
            weekStart: 1,
          )).notifier,
        )
        .refetch();
    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(scope(), NutritionDayScope.all, reason: 'it had loaded before');
  });

  testWidgets('going back to 7 days asks again, so a new week shows', (
    tester,
  ) async {
    final api = _Api()..overview = () async => _overview(3);
    await _pump(tester, api, 'screen-week');
    Future<void> pick(String from, String to) async {
      await tester.tap(find.text(from));
      await tester.pumpAndSettle();
      await tester.tap(find.text(to));
      await tester.pumpAndSettle();
    }

    await pick('7 days', '30 days');
    api.overview =
        () async => {
          ..._overview(1),
          'period': {'startDate': '2026-08-08', 'endDate': '2026-08-14'},
        };
    await pick('30 days', '7 days');
    expect(
      tester.widget<DaySummary>(find.byType(DaySummary)).dateSpan,
      contains('8 – 14'),
    );
  });

  testWidgets('a column tapped while a new range loads picks nothing', (
    tester,
  ) async {
    final api = _Api()..overview = () async => _overview(3);
    await _pump(tester, api, 'screen-pending');
    final held = Completer<Map<String, dynamic>>();
    api.overview = () => held.future;
    await tester.tap(find.text('7 days'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('30 days'));
    await tester.pumpAndSettle();
    final summary = tester.widget<DaySummary>(find.byType(DaySummary));
    summary.onSelect(0);
    held.complete({
      ..._overview(
        3,
        series: [
          {
            'metric': 'calories',
            'labelKey': 'calories',
            'unit': 'kcal',
            'buckets': [
              {
                'startDate': '2026-07-09',
                'endDate': '2026-07-15',
                'value': 1500,
              },
            ],
          },
        ],
      ),
      'resolvedRange': '30d',
    });
    await tester.pumpAndSettle();
    expect(
      tester.widget<DaySummary>(find.byType(DaySummary)).selectedIndex,
      isNull,
    );
  });

  testWidgets('macros without a counted day are a dash, not zero', (
    tester,
  ) async {
    final api =
        _Api()
          ..overview =
              () async => {
                ..._overview(1),
                'calorieAverages': {
                  'all': {'averagePerDay': 900, 'days': 1},
                  'complete': {'averagePerDay': null, 'days': 0},
                },
                'macros': [
                  {
                    'key': 'protein',
                    'labelKey': 'nutrition.macros.protein',
                    'averagePerDay': 0,
                    'target': 147,
                    'unit': 'g',
                    'consistencyPct': null,
                    'nutrientType': 'range',
                  },
                ],
              };
    await _pump(tester, api, 'screen-partial');
    expect(find.text('— / 147 g'), findsOneWidget);
    expect(find.text('0 of 1 day counted'), findsNothing);
    expect(find.textContaining('No day reached 85%'), findsOneWidget);
  });

  testWidgets('the card and the macros change days together', (tester) async {
    Map<String, dynamic> of({required double protein}) => {
      ..._overview(5),
      'calorieAverages': {
        'all': {'averagePerDay': 1200, 'days': 5},
        'complete': {'averagePerDay': 2000, 'days': 3},
      },
      'macros': [
        {
          'key': 'protein',
          'labelKey': 'nutrition.macros.protein',
          'averagePerDay': protein,
          'target': 147,
          'unit': 'g',
          'consistencyPct': null,
          'nutrientType': 'range',
        },
      ],
    };
    final api = _Api()..overview = () async => of(protein: 140);
    await _pump(tester, api, 'screen-together');
    final held = Completer<Map<String, dynamic>>();
    api.overview = () => held.future;
    await tester.tap(find.byType(CountedDaysRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pumpAndSettle();
    expect(find.text('2,000'), findsOneWidget);
    expect(find.text('140 / 147 g'), findsOneWidget);

    await tester.tap(find.byType(CountedDaysRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Complete days'));
    await tester.pumpAndSettle();
    expect(api.paths.last, contains('days=complete'));
    await tester.tap(find.byType(CountedDaysRow));
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pumpAndSettle();
    expect(api.paths.last, contains('days=all'));

    held.complete(of(protein: 90.4));
    await tester.pumpAndSettle();
    expect(find.text('1,200'), findsOneWidget);
    expect(find.text('90.4 / 147 g'), findsOneWidget);
  });

  testWidgets('a refresh that moves the dates drops the tapped column', (
    tester,
  ) async {
    Map<String, dynamic> from(String day) => {
      ..._overview(
        3,
        series: [
          {
            'metric': 'calories',
            'labelKey': 'calories',
            'unit': 'kcal',
            'buckets': [
              {'startDate': day, 'endDate': day, 'value': 1500},
            ],
          },
        ],
      ),
      'period': {'startDate': day, 'endDate': '2026-08-14'},
    };
    final api = _Api()..overview = () async => from('2026-08-07');
    final container = await _pump(tester, api, 'screen-moves');
    DaySummary summary() => tester.widget(find.byType(DaySummary));
    summary().onSelect(0);
    await tester.pumpAndSettle();
    final notifier = container.read(
      nutritionOverviewProvider(_arg('screen-moves')).notifier,
    );
    await notifier.refetch();
    await tester.pumpAndSettle();
    expect(summary().selectedIndex, 0);

    api.overview = () async => from('2026-08-08');
    await notifier.refetch();
    await tester.pumpAndSettle();
    expect(summary().selectedIndex, isNull);
  });

  testWidgets('a new range keeps naming the days of the numbers it shows', (
    tester,
  ) async {
    final api = _Api()..overview = () async => _overview(3);
    await _pump(tester, api, 'screen-seed');
    Future<void> pickDays(String label) async {
      await tester.tap(find.byType(CountedDaysRow));
      await tester.pumpAndSettle();
      await tester.tap(find.text(label));
      await tester.pumpAndSettle();
    }

    await pickDays('All logged days');
    api.overview = () async => throw StateError('offline');
    await pickDays('Complete days');
    await tester.pumpAndSettle(const Duration(seconds: 3));
    DaySummary summary() => tester.widget(find.byType(DaySummary));
    expect(summary().scope, NutritionDayScope.complete);

    final held = Completer<Map<String, dynamic>>();
    api.overview = () => held.future;
    await tester.tap(find.text('7 days'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('30 days'));
    await tester.pumpAndSettle();
    expect(summary().scope, NutritionDayScope.all);
    expect(summary().pickedScope, NutritionDayScope.complete);

    held.complete(_overview(9));
    await tester.pumpAndSettle();
    expect(summary().scope, NutritionDayScope.complete);
  });
}
