import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart'
    as dash;
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/today_widget/data/today_widget_day.dart';
import 'package:kallo_mobile/features/today_widget/data/today_widget_record_store.dart';
import 'package:kallo_mobile/features/today_widget/data/today_widget_store.dart';
import 'package:kallo_mobile/features/today_widget/logic/today_widget_sync.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import '../../l10n_test_loader.dart';

const _date = '2026-12-19';
final _offline = ApiError('OFFLINE', 503, false, 'offline');

class _WidgetStore extends TodayWidgetStore {
  _WidgetStore() : super(hasWidget: true);
  final List<Map<String, Object?>> saved = [];

  @override
  Future<void> save(Map<String, Object?> snapshot) async => saved.add(snapshot);
}

class _Records extends TodayWidgetRecordStore {
  _Records([this.record]);
  TodayWidgetRecord? record;

  @override
  Future<TodayWidgetRecord?> load() async => record;

  @override
  Future<void> save(TodayWidgetRecord next) async => record = next;

  @override
  Future<void> clear() async => record = null;
}

class _Cache extends DashboardCache {
  Map<String, dynamic>? saved;

  @override
  Future<Map<String, dynamic>?> takeOnce(
    String userId,
    String date,
    int tz, {
    DashboardCacheSlot slot = DashboardCacheSlot.bundle,
  }) async {
    final bundle = saved;
    saved = null;
    return bundle;
  }

  @override
  Future<void> save(
    String userId,
    String date,
    int tz,
    Map<String, dynamic> bundle, {
    DashboardCacheSlot slot = DashboardCacheSlot.bundle,
  }) async {}
}

class _Api extends ApiClient {
  final List<({String path, Completer<Object?> reply})> waiting = [];

  @override
  Future<T> get<T>(String path) async {
    final reply = Completer<Object?>();
    waiting.add((path: path, reply: reply));
    return (await reply.future) as T;
  }

  List<Completer<Object?>> take(String path) {
    final found = [
      for (final call in waiting)
        if (call.path.startsWith(path)) call.reply,
    ];
    waiting.removeWhere((call) => found.contains(call.reply));
    return found;
  }
}

Map<String, dynamic> _meal(String text, num? kcal, {String id = 'm1'}) => {
  'id': id,
  'rawInput': text,
  'loggedAt': DateTime(2026, 12, 19, 12, 30).toUtc().toIso8601String(),
  'nutrition': {
    'caloriesKcal': kcal,
    'proteinG': 30,
    'carbohydrateG': 55,
    'fatG': 12,
  },
};

Map<String, dynamic> _day(List<Map<String, dynamic>> meals) => {
  'persistedMeals': meals,
  'pendingConfirmations': <dynamic>[],
};

Map<String, dynamic> _bundle(List<Map<String, dynamic>> meals) => {
  'profile': null,
  'day': _day(meals),
  'weightSummary': {
    'range': '30d',
    'weights': <dynamic>[],
    'weightDates': <dynamic>[],
    'currentWeight': 70.0,
    'todayWeight': null,
    'weightPlaceholder': 70.0,
    'daysLogged': 0,
    'periodStartWeight': 70.0,
    'expectedEndWeight': 70.0,
    'goalDirection': 'down',
    'periodElapsedDays': 0,
    'projectedEndWeight': 70.0,
    'canProject': false,
  },
  'heatmap': {'cells': <dynamic>[], 'monthHeaders': <dynamic>[]},
};

TodayWidgetRecord _record({
  String userId = 'u1',
  String date = _date,
  bool stale = false,
  MacroGoal? goal,
}) => TodayWidgetRecord(
  stale: stale,
  profile: LoggingProfile(
    userId: userId,
    calorieTarget: 1932,
    proteinTargetG: 145,
    carbsTargetG: 169,
    fatTargetG: 75,
    goal: goal,
  ),
  day: TodayWidgetDay(
    date: date,
    syncedAt: DateTime.parse('$date 09:05:00'),
    meals: [
      (
        loggedAt: DateTime.parse('$date 08:15:00').toUtc().toIso8601String(),
        rawInput: 'cháo',
        kcal: 300,
        protein: 10,
        carbs: 40,
        fat: 8,
      ),
    ],
  ),
);

class _DisposeWithTree extends StatefulWidget {
  const _DisposeWithTree({required this.container, required this.child});

  final ProviderContainer container;
  final Widget child;

  @override
  State<_DisposeWithTree> createState() => _DisposeWithTreeState();
}

class _DisposeWithTreeState extends State<_DisposeWithTree> {
  @override
  void dispose() {
    widget.container.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

class _Harness {
  _Harness(this.tester, {TodayWidgetRecord? record})
    : records = _Records(record);

  final WidgetTester tester;
  final _Records records;
  final widget = _WidgetStore();
  final cache = _Cache();
  final api = _Api();
  final account = StateProvider<String?>((ref) => 'u1');
  DateTime now = DateTime(2026, 12, 19, 12, 40);

  late final container = ProviderContainer(
    overrides: [
      sessionProvider.overrideWith((ref) => Stream<Session?>.value(null)),
      signedInUserIdProvider.overrideWith((ref) => ref.watch(account)),
      todayWidgetStoreProvider.overrideWithValue(widget),
      todayWidgetRecordStoreProvider.overrideWithValue(records),
      dashboardCacheProvider.overrideWithValue(cache),
      apiClientProvider.overrideWithValue(api),
    ],
  );

  Map<String, Object?> get last => widget.saved.last;
  num get kcal => (last['eaten']! as Map)['kcal'] as num;
  num get target => (last['target']! as Map)['kcal'] as num;

  ProviderOrFamily log([String userId = 'u1']) =>
      loggingDayProvider(LoggingDayArgs(userId, _date));

  Future<void> start() async {
    await tester.pumpWidget(
      _DisposeWithTree(
        container: container,
        child: UncontrolledProviderScope(
          container: container,
          child: EasyLocalization(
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
                    builder:
                        (context, child) => TodayWidgetSync(
                          now: () => now,
                          child: child ?? const SizedBox(),
                        ),
                    home: const SizedBox(),
                  ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> answer(String path, Object? body) async {
    final replies = api.take(path);
    expect(replies, isNotEmpty, reason: path);
    for (final reply in replies) {
      reply.complete(body);
    }
    await tester.pumpAndSettle();
  }

  Future<void> fail(String path) async {
    final replies = api.take(path);
    expect(replies, isNotEmpty, reason: path);
    for (final reply in replies) {
      reply.completeError(_offline);
    }
    await tester.pumpAndSettle();
  }

  Future<void> loadProfile([int kcal = 1932, String? goal]) => answer(
    '/api/v1/onboarding/profile',
    {'calorieTarget': kcal, 'goal': goal},
  );

  Future<void> loadLog(List<Map<String, dynamic>> meals) =>
      answer('/api/v1/logging/day', _day(meals));

  void expectSavedCopyInApp(int meals) {
    final bundle = container.read(
      dash.dashboardBundleProvider((userId: 'u1', date: _date)),
    );
    expect(bundle.isLoading, isTrue);
    expect(bundle.valueOrNull!.day.persistedMeals, hasLength(meals));
  }

  Future<void> refreshLog() async {
    container.invalidate(log());
    await tester.pumpAndSettle();
  }

  Future<void> switchTo(String? userId) async {
    container.read(account.notifier).state = userId;
    await tester.pump();
    await tester.pump();
  }

  Future<void> resume() async {
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
  }
}

void _expectAnonymous(Map<String, Object?> snapshot) {
  expect(snapshot['waiting'], isTrue);
  expect(snapshot['signedIn'], isFalse);
  expect(snapshot['showRemaining'], isFalse);
  expect(snapshot['empty'], isFalse);
  expect(snapshot['staleAt'], '');
  expect(snapshot['meals'], isEmpty);
  expect((snapshot['target']! as Map).values, everyElement(0));
  expect((snapshot['eaten']! as Map).values, everyElement(0));
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/shared_preferences'),
      (call) async => call.method == 'getAll' ? <String, Object>{} : null,
    );
    for (final channel in ['messages', 'events']) {
      messenger.setMockMethodCallHandler(
        MethodChannel('com.llfbandit.app_links/$channel'),
        (call) async => null,
      );
    }
    await EasyLocalization.ensureInitialized();
  });

  group('account switch', () {
    testWidgets('clears the last person at once, then shows the new one', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.kcal, 450);
      expect(h.records.record!.profile.userId, 'u1');

      h.widget.saved.clear();
      await h.switchTo('u2');
      _expectAnonymous(h.last);
      expect(h.records.record, isNull);

      await h.loadLog([_meal('salad', 200)]);
      h.widget.saved.forEach(_expectAnonymous);
      await h.fail('/api/v1/onboarding/profile');
      h.widget.saved.forEach(_expectAnonymous);

      h.container.invalidate(profileProvider);
      await tester.pumpAndSettle();
      await h.loadProfile(1700);
      expect(h.last['waiting'], isFalse);
      expect(h.last['signedIn'], isTrue);
      expect(h.kcal, 200);
      expect(h.target, 1700);
      expect(h.records.record!.profile.userId, 'u2');
      expect(h.last.toString(), isNot(contains('u2')));
    });

    testWidgets('a late reply for the last person changes nothing', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      final late = h.api.take('/api/v1/');
      expect(late, hasLength(2));

      await h.switchTo('u2');
      h.widget.saved.clear();
      late.first.complete(_bundle([_meal('phở bò', 450)]));
      late.last.complete(_day([_meal('phở bò', 450)]));
      await h.loadProfile(1700);
      h.widget.saved.forEach(_expectAnonymous);
      expect(h.records.record, isNull);
    });

    testWidgets('the saved dashboard copy never ends the wait', (tester) async {
      final h = _Harness(tester)..cache.saved = _bundle(const []);
      await h.start();
      h.expectSavedCopyInApp(0);
      await h.loadProfile();
      _expectAnonymous(h.last);
      await h.fail('/api/v1/dashboard');
      await h.fail('/api/v1/logging/day');
      h.widget.saved.forEach(_expectAnonymous);
    });

    testWidgets('the same person signing back in waits for a fresh day', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);

      await h.switchTo(null);
      expect(h.last['signedIn'], isFalse);
      expect(h.last['waiting'], isFalse);
      expect(h.records.record, isNull);

      await h.switchTo('u1');
      _expectAnonymous(h.last);
    });
  });

  group('goal', () {
    testWidgets('a new goal moves the headline without a new day', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.last['showRemaining'], isFalse);

      h.container.invalidate(profileProvider);
      await tester.pumpAndSettle();
      await h.loadProfile(1932, 'cutting');
      expect(h.last['showRemaining'], isTrue);
      expect(h.kcal, 450);
      expect(h.records.record!.profile.goal, MacroGoal.cutting);
    });

    testWidgets('the next person never inherits it', (tester) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile(1932, 'cutting');
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.last['showRemaining'], isTrue);

      await h.switchTo('u2');
      _expectAnonymous(h.last);
      await h.loadProfile(1700, 'bulking');
      await h.loadLog([_meal('salad', 200)]);
      expect(h.last['showRemaining'], isFalse);
      expect(h.target, 1700);
    });

    testWidgets('it survives an offline restart', (tester) async {
      final h = _Harness(tester, record: _record(goal: MacroGoal.cutting));
      await h.start();
      await h.fail('/api/v1/onboarding/profile');
      await h.fail('/api/v1/logging/day');
      expect(h.last['showRemaining'], isTrue);
      expect(h.kcal, 300);
      expect(h.last['staleAt'], '9:05\u00a0AM');
    });
  });

  group('refresh', () {
    testWidgets('a failure keeps the totals and dates them', (tester) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.last['staleAt'], '');

      h.now = DateTime(2026, 12, 19, 14);
      await h.resume();
      expect(h.last['staleAt'], '');

      await h.refreshLog();
      expect(h.last['staleAt'], '');
      await h.fail('/api/v1/logging/day');
      expect(h.last['staleAt'], '12:40\u00a0PM');
      expect(h.kcal, 450);
      expect(h.target, 1932);

      h.now = DateTime(2026, 12, 19, 15);
      await h.resume();
      expect(h.last['staleAt'], '12:40\u00a0PM');

      await h.refreshLog();
      expect(h.last['staleAt'], '12:40\u00a0PM');
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.last['staleAt'], '');

      h.now = DateTime(2026, 12, 19, 16);
      await h.refreshLog();
      await h.fail('/api/v1/logging/day');
      expect(h.last['staleAt'], '3:00\u00a0PM');
    });

    testWidgets('either copy succeeding clears the other one failing', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.fail('/api/v1/dashboard');
      _expectAnonymous(h.last);
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.last['staleAt'], '');
      await h.resume();
      expect(h.last['staleAt'], '');

      h.now = DateTime(2026, 12, 19, 14);
      h.container.invalidate(
        dash.dashboardBundleProvider((userId: 'u1', date: _date)),
      );
      await tester.pumpAndSettle();
      await h.fail('/api/v1/dashboard');
      expect(h.last['staleAt'], '12:40\u00a0PM');
    });

    testWidgets('a profile failure alone does not date the day', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);
      h.container.invalidate(profileProvider);
      await tester.pumpAndSettle();
      await h.fail('/api/v1/onboarding/profile');
      expect(h.target, 1932);
      expect(h.last['staleAt'], '');
    });

    testWidgets('an edit shows at once without counting as a refresh', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      await h.loadLog([_meal('phở bò', 450)]);

      h.now = DateTime(2026, 12, 19, 13, 30);
      h.container
          .read(loggingDayProvider(const LoggingDayArgs('u1', _date)).notifier)
          .reconcileMeal(PersistedMeal.fromJson(_meal('phở bò', 500)));
      await tester.pumpAndSettle();
      expect(h.kcal, 500);
      expect(h.last['staleAt'], '');

      await h.refreshLog();
      await h.fail('/api/v1/logging/day');
      expect(h.kcal, 500);
      expect(h.last['staleAt'], '12:40\u00a0PM');

      h.container
          .read(loggingDayProvider(const LoggingDayArgs('u1', _date)).notifier)
          .reconcileMeal(PersistedMeal.fromJson(_meal('phở bò', 520)));
      await tester.pumpAndSettle();
      expect(h.kcal, 520);
      expect(h.last['staleAt'], '12:40\u00a0PM');
    });

    testWidgets('the time is when the reply landed, not when it was drawn', (
      tester,
    ) async {
      final h = _Harness(tester);
      await h.start();
      await h.loadProfile();
      h.api
          .take('/api/v1/logging/day')
          .single
          .complete(_day([_meal('phở bò', 450)]));
      await tester.idle();
      h.now = DateTime(2026, 12, 19, 14);
      await tester.pumpAndSettle();
      expect(h.kcal, 450);

      await h.refreshLog();
      await h.fail('/api/v1/logging/day');
      expect(h.last['staleAt'], '12:40\u00a0PM');
    });
  });

  group('cold start', () {
    testWidgets('offline, the same person keeps their day, dated', (
      tester,
    ) async {
      final h = _Harness(tester, record: _record());
      await h.start();
      expect(h.widget.saved.map((s) => s['waiting']), everyElement(isFalse));
      expect(h.kcal, 300);
      expect(h.target, 1932);
      expect(h.last['staleAt'], '');

      await h.fail('/api/v1/onboarding/profile');
      await h.fail('/api/v1/dashboard');
      await h.fail('/api/v1/logging/day');
      expect(h.kcal, 300);
      expect(h.last['staleAt'], '9:05\u00a0AM');
      expect(h.records.record!.stale, isTrue);
    });

    testWidgets('a day that was already dated stays dated', (tester) async {
      final h = _Harness(tester, record: _record(stale: true));
      await h.start();
      expect(h.last['staleAt'], '9:05\u00a0AM');
      await h.loadLog([_meal('phở bò', 450)]);
      expect(h.kcal, 450);
      expect(h.last['staleAt'], '');
    });

    testWidgets('the saved dashboard copy is not a refresh', (tester) async {
      final h = _Harness(tester, record: _record())
        ..cache.saved = _bundle(const []);
      await h.start();
      h.expectSavedCopyInApp(0);
      expect(h.kcal, 300);
      await h.fail('/api/v1/dashboard');
      expect(h.kcal, 300);
      expect(h.last['empty'], isFalse);
      expect(h.last['staleAt'], '9:05\u00a0AM');
    });

    testWidgets('a fetched dashboard replaces the saved copy', (tester) async {
      final h = _Harness(tester, record: _record(stale: true))
        ..cache.saved = _bundle(const []);
      await h.start();
      h.expectSavedCopyInApp(0);
      expect(h.last['staleAt'], '9:05\u00a0AM');
      await h.answer('/api/v1/dashboard', _bundle([_meal('phở bò', 450)]));
      expect(h.kcal, 450);
      expect(h.last['staleAt'], '');
    });

    testWidgets('someone else’s saved day is never shown', (tester) async {
      final h = _Harness(tester, record: _record(userId: 'u0'));
      await h.start();
      expect(h.widget.saved, isNotEmpty);
      h.widget.saved.forEach(_expectAnonymous);
    });

    testWidgets('yesterday’s day keeps its own date and no time', (
      tester,
    ) async {
      final h = _Harness(
        tester,
        record: _record(date: '2026-12-18', stale: true),
      );
      await h.start();
      await h.fail('/api/v1/logging/day');
      expect(h.last['date'], '2026-12-18');
      expect(h.last['staleAt'], '');
      expect(h.target, 1932);
    });
  });

  testWidgets('a new day is only empty once its log has loaded', (
    tester,
  ) async {
    final h = _Harness(tester);
    await h.start();
    await h.loadProfile();
    await h.loadLog([_meal('phở bò', 450)]);

    h.now = DateTime(2026, 12, 20, 7, 12);
    await h.resume();
    expect(h.last['date'], _date);
    expect(h.last['empty'], isFalse);
    await h.fail('/api/v1/logging/day');
    expect(h.last['date'], _date);
    expect(h.last['empty'], isFalse);
    expect(h.last['staleAt'], '');

    h.container.invalidate(
      loggingDayProvider(const LoggingDayArgs('u1', '2026-12-20')),
    );
    await tester.pumpAndSettle();
    await h.loadLog(const []);
    expect(h.last['date'], '2026-12-20');
    expect(h.last['empty'], isTrue);
    expect(h.kcal, 0);
    expect(h.target, 1932);
  });
}
