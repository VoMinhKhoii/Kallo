import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/view_state.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';

const _date = '2026-08-10';

const _profile = LoggingProfile(
  userId: 'u1',
  calorieTarget: 2000,
  proteinTargetG: 150,
  carbsTargetG: 200,
  fatTargetG: 60,
);

const _pho = PersistedMeal(
  id: 'pho',
  rawInput: 'pho',
  loggedAt: '2026-08-10T12:00:00.000Z',
  nutrition: MealNutrition(
    caloriesKcal: 450,
    proteinG: 30,
    carbohydrateG: 50,
    fatG: 12,
  ),
  mealItemGroups: [],
);

FeedViewState _view({
  LoggingDayData? day,
  bool loading = false,
  bool error = false,
  bool accessLost = false,
  StreamAnalysisState stream = StreamAnalysisState.initial,
}) => FeedViewState.from(
  day: day,
  dayIsLoading: loading,
  dayHasError: error,
  dayAccessLost: accessLost,
  stream: stream,
  profile: _profile,
  date: _date,
  pendingRemovalIds: const {},
  hasFailedAttempt: false,
);

const _cached = LoggingDayData(
  persistedMeals: [_pho],
  pendingConfirmations: [],
);

class _FlakyDay extends LoggingDayNotifier {
  static bool fail = false;

  @override
  Future<LoggingDayData> build(LoggingDayArgs arg) async {
    if (fail) throw Exception('offline');
    return _cached;
  }
}

void main() {
  test('a refreshed day carries no error and real totals', () {
    final view = _view(day: _cached);

    expect(view.hasError, isFalse);
    expect(view.isRetrying, isFalse);
    expect(view.totalsUnavailable, isFalse);
    expect(view.incompleteTotals, isEmpty);
    expect(view.showPartialDayNotice, isTrue);
  });

  test('a failed refresh over cached meals keeps cards, totals and notice', () {
    final view = _view(day: _cached, error: true);

    expect(view.hasError, isFalse);
    expect(view.isRetrying, isFalse);
    expect(view.entries, hasLength(1));
    expect(view.totalsUnavailable, isFalse);
    expect(view.dailyCalories, 450);
    expect(view.showPartialDayNotice, isTrue);
  });

  test('a day whose access was lost keeps nothing from the cache', () {
    final view = _view(day: _cached, error: true, accessLost: true);

    expect(view.hasError, isTrue);
    expect(view.entries, isEmpty);
    expect(view.persistedMeals, isEmpty);
    expect(view.dailyCalories, 0);
    expect(view.totalsUnavailable, isTrue);
    expect(view.showPartialDayNotice, isFalse);
  });

  test('a day that never loaded has no totals to show', () {
    final view = _view(error: true);

    expect(view.totalsUnavailable, isTrue);
    expect(view.entries, isEmpty);
    expect(view.showPartialDayNotice, isFalse);
  });

  test('a live turn on a day that never loaded still counts as content', () {
    final view = _view(
      error: true,
      stream: const StreamAnalysisState(
        status: StreamStatus.decomposing,
        loggedDate: _date,
      ),
    );

    expect(view.hasLiveTail, isTrue);
    expect(view.totalsUnavailable, isTrue);
  });

  test('only a day with nothing kept shows a busy retry', () {
    expect(_view(error: true, loading: true).isRetrying, isTrue);
    expect(_view(error: true, loading: true).hasError, isTrue);
    expect(_view(day: _cached, error: true, loading: true).isRetrying, isFalse);
    expect(_view(day: _cached, loading: true).isRetrying, isFalse);
  });

  test('the day query keeps its meals and its error through a retry', () async {
    final container = ProviderContainer(
      overrides: [loggingDayProvider.overrideWith(_FlakyDay.new)],
    );
    addTearDown(container.dispose);
    addTearDown(() => _FlakyDay.fail = false);
    const args = LoggingDayArgs('u1', _date);
    final sub = container.listen(loggingDayProvider(args), (_, _) {});
    addTearDown(sub.close);
    await container.read(loggingDayProvider(args).future);

    _FlakyDay.fail = true;
    await expectLater(
      container.read(loggingDayProvider(args).notifier).refresh(),
      throwsException,
    );
    final failed = container.read(loggingDayProvider(args));
    expect(failed.hasError, isTrue);
    expect(failed.valueOrNull?.persistedMeals, hasLength(1));

    _FlakyDay.fail = false;
    container.invalidate(loggingDayProvider(args));
    final retrying = container.read(loggingDayProvider(args));
    expect(retrying.isLoading, isTrue);
    expect(retrying.hasError, isTrue);
    expect(retrying.valueOrNull?.persistedMeals, hasLength(1));

    await container.read(loggingDayProvider(args).future);
    expect(container.read(loggingDayProvider(args)).hasError, isFalse);
  });
}
