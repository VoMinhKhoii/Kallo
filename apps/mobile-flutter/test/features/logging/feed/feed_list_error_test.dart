import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/view_state.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/feed_list.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/feed_scroll_pin.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/summary/macro_summary.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/feedback/kallo_surface_state.dart';
import 'package:kallo_mobile/shared/widgets/gauge/calorie_dial.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

const _date = '2026-08-11';

const _profile = LoggingProfile(
  userId: 'u1',
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 200,
  fatTargetG: 60,
);

const _lunch = PersistedMeal(
  id: 'm-lunch',
  rawInput: 'm-lunch',
  loggedAt: '2026-08-11T12:00:00.000Z',
  nutrition: MealNutrition(
    caloriesKcal: 480,
    proteinG: 30,
    carbohydrateG: 50,
    fatG: 12,
  ),
  mealItemGroups: [],
);

FeedViewState _view({
  List<PersistedMeal>? saved,
  bool error = false,
  bool loading = false,
  bool accessLost = false,
  StreamAnalysisState stream = StreamAnalysisState.initial,
}) => FeedViewState.from(
  day:
      saved == null
          ? null
          : LoggingDayData(persistedMeals: saved, pendingConfirmations: []),
  dayIsLoading: loading,
  dayHasError: error,
  dayAccessLost: accessLost,
  stream: stream,
  profile: _profile,
  date: _date,
  pendingRemovalIds: const {},
  hasFailedAttempt: false,
);

Widget _host(
  Widget child, {
  EdgeInsets viewInsets = EdgeInsets.zero,
  Locale locale = const Locale('en'),
}) => ProviderScope(
  child: EasyLocalization(
    supportedLocales: const [Locale('en'), Locale('vi')],
    path: 'assets/l10n',
    fallbackLocale: const Locale('en'),
    startLocale: locale,
    assetLoader: const FsL10nLoader(),
    child: Builder(
      builder:
          (context) => MaterialApp(
            localizationsDelegates: context.localizationDelegates,
            supportedLocales: context.supportedLocales,
            locale: context.locale,
            home: Builder(
              builder:
                  (context) => MediaQuery(
                    data: MediaQuery.of(
                      context,
                    ).copyWith(disableAnimations: true, viewInsets: viewInsets),
                    child: Scaffold(
                      resizeToAvoidBottomInset: false,
                      body: child,
                    ),
                  ),
            ),
          ),
    ),
  ),
);

Widget _feed(
  FeedViewState view, {
  VoidCallback? onRetryDay,
  Widget footer = const SizedBox.shrink(),
  double dockHeight = 120,
}) => FeedList(
  view: view,
  dockHeight: dockHeight,
  scrollController: ScrollController(),
  pin: FeedScrollPinHandle(),
  onDiscardPending: (_) {},
  footer: footer,
  confirmPending: false,
  onRefresh: () async {},
  onRetryDay: onRetryDay ?? () {},
  onRemoveMeal: (_) {},
  onUpdateMeal: (_, {required edits, required removeIds}) async {},
  onLogAgain: (_) async {},
  onConfirm: (_, _) {},
  onConfirmCheat: (_, _) {},
);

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

  void size(WidgetTester tester, Size size) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  const illustrated = 'Could not load this day';
  Finder retry() => find.text('Retry day');

  testWidgets('a failed refresh keeps the cards with no warning or retry', (
    tester,
  ) async {
    size(tester, const Size(800, 2000));
    await tester.pumpWidget(_host(_feed(_view(saved: [_lunch], error: true))));
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('m-lunch')), findsOneWidget);
    expect(find.text(illustrated), findsNothing);
    expect(retry(), findsNothing);
    expect(find.text('Try again'), findsNothing);
  });

  testWidgets('a pull over a failed refresh stays quiet while it runs', (
    tester,
  ) async {
    size(tester, const Size(800, 2000));
    await tester.pumpWidget(
      _host(_feed(_view(saved: [_lunch], error: true, loading: true))),
    );
    await tester.pump();

    expect(find.byKey(const ValueKey('m-lunch')), findsOneWidget);
    expect(find.text(illustrated), findsNothing);
    expect(retry(), findsNothing);
  });

  testWidgets('a live turn on a day that never loaded keeps its card', (
    tester,
  ) async {
    size(tester, const Size(800, 2000));
    var retries = 0;
    await tester.pumpWidget(
      _host(
        _feed(
          _view(
            error: true,
            stream: const StreamAnalysisState(
              status: StreamStatus.decomposing,
              loggedDate: _date,
            ),
          ),
          onRetryDay: () => retries++,
          footer: const SizedBox(key: ValueKey('live-turn'), height: 80),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('live-turn')), findsOneWidget);
    expect(find.text(illustrated), findsNothing);
    expect(retry(), findsNothing);
    expect(
      find.textContaining('Couldn’t load this day’s meals.'),
      findsOneWidget,
    );
    final row = find.byType(AdjacentRetry);
    expect(tester.getSize(row).height, lessThanOrEqualTo(64));
    expect(
      tester.getBottomLeft(row).dy,
      lessThanOrEqualTo(
        tester.getTopLeft(find.byKey(const ValueKey('live-turn'))).dy,
      ),
    );
    await tester.tap(row);
    expect(retries, 1);
  });

  testWidgets('the compact retry is busy while the day reloads', (
    tester,
  ) async {
    size(tester, const Size(320, 568));
    var retries = 0;
    await tester.pumpWidget(
      _host(
        _feed(
          _view(
            error: true,
            loading: true,
            stream: const StreamAnalysisState(
              status: StreamStatus.decomposing,
              loggedDate: _date,
            ),
          ),
          onRetryDay: () => retries++,
          footer: const SizedBox(key: ValueKey('live-turn'), height: 80),
        ),
        locale: const Locale('vi'),
      ),
    );
    await tester.pump();

    expect(tester.takeException(), isNull);
    final row = find.byType(AdjacentRetry);
    expect(tester.widget<AdjacentRetry>(row).busy, isTrue);
    await tester.tap(row, warnIfMissed: false);
    expect(retries, 0);
  });

  testWidgets('a day whose access was lost shows the error, not the cache', (
    tester,
  ) async {
    size(tester, const Size(390, 844));
    await tester.pumpWidget(
      _host(_feed(_view(saved: [_lunch], error: true, accessLost: true))),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('m-lunch')), findsNothing);
    expect(find.text(illustrated), findsOneWidget);
  });

  testWidgets('nothing to show: the illustrated error, once, busy on retry', (
    tester,
  ) async {
    size(tester, const Size(390, 844));
    var retries = 0;
    await tester.pumpWidget(
      _host(_feed(_view(error: true), onRetryDay: () => retries++)),
    );
    await tester.pumpAndSettle();

    expect(find.text(illustrated), findsOneWidget);
    expect(find.text('Retry day'), findsOneWidget);
    await tester.tap(find.text('Retry day'));
    expect(retries, 1);

    await tester.pumpWidget(
      _host(
        _feed(_view(error: true, loading: true), onRetryDay: () => retries++),
      ),
    );
    await tester.pump();
    expect(
      tester.widget<KalloButton>(find.byType(KalloButton)).loading,
      isTrue,
    );
    await tester.tap(find.byType(KalloButton), warnIfMissed: false);
    expect(retries, 1);
  });

  testWidgets('a small phone shows the whole retry above the composer', (
    tester,
  ) async {
    const screen = Size(320, 568);
    const top = 82.0;
    const dock = 133.0;
    size(tester, screen);
    var retries = 0;
    await tester.pumpWidget(
      _host(
        Column(
          children: [
            const SizedBox(height: top),
            Expanded(
              child: _feed(
                _view(error: true),
                dockHeight: dock,
                onRetryDay: () => retries++,
              ),
            ),
          ],
        ),
        locale: const Locale('vi'),
      ),
    );
    await tester.pumpAndSettle();

    final button = find.byType(KalloButton);
    expect(
      tester.getBottomLeft(button).dy,
      lessThanOrEqualTo(screen.height - dock),
    );
    expect(
      tester.getTopLeft(find.byType(KalloSurfaceState)).dy,
      greaterThanOrEqualTo(top),
    );
    await tester.tap(find.text('Tải lại ngày'));
    expect(retries, 1);
  });

  testWidgets('the keyboard leaves Retry day clear of the composer fade', (
    tester,
  ) async {
    const screen = Size(402, 874);
    const keyboard = 334.0;
    const dock = 133.0;
    size(tester, screen);
    await tester.pumpWidget(
      _host(
        Column(
          children: [
            const SizedBox(height: 116),
            Expanded(child: _feed(_view(error: true), dockHeight: dock)),
          ],
        ),
        viewInsets: const EdgeInsets.only(bottom: keyboard),
      ),
    );
    await tester.pumpAndSettle();

    final button = find.byType(KalloButton);
    expect(button.hitTestable(), findsOneWidget);
    expect(
      tester.getBottomLeft(button).dy,
      lessThanOrEqualTo(screen.height - dock - keyboard),
    );
  });

  testWidgets('the illustrated error scrolls to its retry over a keyboard', (
    tester,
  ) async {
    size(tester, const Size(320, 568));
    await tester.pumpWidget(
      _host(
        _feed(_view(error: true)),
        viewInsets: const EdgeInsets.only(bottom: 260),
        locale: const Locale('vi'),
      ),
    );
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, -2000));
    await tester.pumpAndSettle();
    expect(
      tester.getBottomLeft(find.byType(KalloButton)).dy,
      lessThanOrEqualTo(568 - 120 - 260),
    );
    expect(find.byType(KalloButton).hitTestable(), findsOneWidget);
  });

  testWidgets('the summary keeps kept totals and hides made-up ones', (
    tester,
  ) async {
    size(tester, const Size(390, 844));
    await tester.pumpWidget(
      _host(MacroSummary(view: _view(error: true), profile: _profile)),
    );
    await tester.pump();
    expect(find.byType(CalorieDial), findsNothing);

    await tester.pumpWidget(
      _host(
        MacroSummary(
          view: _view(saved: [_lunch], error: true, accessLost: true),
          profile: _profile,
        ),
      ),
    );
    await tester.pump();
    expect(find.byType(CalorieDial), findsNothing);

    await tester.pumpWidget(
      _host(
        MacroSummary(
          view: _view(saved: [_lunch], error: true),
          profile: _profile,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(CalorieDial), findsOneWidget);
  });
}
