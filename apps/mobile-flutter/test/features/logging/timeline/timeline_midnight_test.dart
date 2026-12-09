import 'package:easy_localization/easy_localization.dart' hide TextDirection;
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/logging_keys.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/feed_area.dart';
import 'package:kallo_mobile/features/logging/widgets/timeline/timeline_chip.dart';
import 'package:kallo_mobile/features/logging/widgets/timeline/timeline_day_cell.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/http/query_cache.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../../onboarding/onboarding_test_support.dart' show testSession;

class _EmptyDaysApi extends ApiClient {
  @override
  Future<T> get<T>(String path) async {
    if (path.startsWith('/api/v1/onboarding/profile')) {
      return <String, dynamic>{'calorieTarget': 2000} as T;
    }
    if (path.startsWith('/api/v1/meals/dates')) return <dynamic>[] as T;
    return <String, dynamic>{
          'persistedMeals': <dynamic>[],
          'pendingConfirmations': <dynamic>[],
        }
        as T;
  }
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

  final opened = DateTime.now();
  final today = todayDateString(opened);
  final tomorrow = addDays(today, 1);
  DateTime at(int day, int hour, int minute) =>
      DateTime(opened.year, opened.month, opened.day + day, hour, minute);

  Finder cell(String date) => find.byWidgetPredicate(
    (widget) => widget is TimelineDayCell && widget.date == date,
  );
  bool offersTap(WidgetTester tester, String date) => tester
      .getSemantics(
        find.descendant(of: cell(date), matching: find.byType(GestureDetector)),
      )
      .getSemanticsData()
      .hasAction(SemanticsAction.tap);
  String loggingTo(WidgetTester tester) =>
      tester.widget<FeedArea>(find.byType(FeedArea)).date;

  Future<void> openStripAt(
    WidgetTester tester,
    DateTime Function() clock,
  ) async {
    tester.view.physicalSize = const Size(402, 874);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(_EmptyDaysApi()),
          currentSessionProvider.overrideWithValue(testSession()),
          queryNowProvider.overrideWithValue(clock),
        ],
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
                  home: const LoggingScreen(),
                ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byType(TimelineChip));
    await tester.pumpAndSettle();

    expect(offersTap(tester, tomorrow), isFalse);
    await tester.tap(cell(tomorrow), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(loggingTo(tester), today);
  }

  Future<void> pickTheNewDay(WidgetTester tester) async {
    expect(offersTap(tester, tomorrow), isTrue);
    await tester.tap(cell(tomorrow));
    await tester.pumpAndSettle();
    expect(loggingTo(tester), tomorrow);
    await tester.pumpWidget(const SizedBox());
  }

  testWidgets('a screen showing today moves to the new day at midnight', (
    tester,
  ) async {
    var now = at(0, 23, 50);
    await openStripAt(tester, () => now);

    now = at(1, 0, 0);
    await tester.pump(const Duration(minutes: 10));
    await tester.pumpAndSettle();

    expect(loggingTo(tester), tomorrow);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a screen showing another day stays there at midnight', (
    tester,
  ) async {
    var now = at(0, 23, 50);
    await openStripAt(tester, () => now);
    final earlier = addDays(today, -2);
    await tester.tap(cell(earlier));
    await tester.pumpAndSettle();

    now = at(1, 0, 0);
    await tester.pump(const Duration(minutes: 10));
    await tester.pumpAndSettle();

    expect(loggingTo(tester), earlier);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a strip open at midnight starts accepting the new day', (
    tester,
  ) async {
    var now = at(0, 23, 50);
    await openStripAt(tester, () => now);

    now = at(1, 0, 0);
    await tester.pump(const Duration(minutes: 10));
    await tester.pumpAndSettle();

    await pickTheNewDay(tester);
  });

  testWidgets('a strip left open overnight accepts the new day on resume', (
    tester,
  ) async {
    var now = at(0, 22, 0);
    await openStripAt(tester, () => now);

    const away = [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
    ];
    for (final state in away) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    now = at(1, 8, 0);
    for (final state in [...away.reversed.skip(1), AppLifecycleState.resumed]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pumpAndSettle();

    await pickTheNewDay(tester);
  });
}
