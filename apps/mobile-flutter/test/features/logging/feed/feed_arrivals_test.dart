import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/logic/feed/feed_entries.dart';
import 'package:kallo_mobile/features/logging/logic/feed/view_state.dart';

FeedViewState _day(String date, List<String> ids, {bool loading = false}) =>
    FeedViewState(
      date: date,
      persistedMeals: const [],
      pendingConfirmations: const [],
      entries: [
        for (final id in ids)
          SavedEntry(
            PersistedMeal(
              id: id,
              rawInput: id,
              loggedAt: '${date}T08:00:00Z',
              nutrition: const MealNutrition(),
              mealItemGroups: const [],
            ),
          ),
      ],
      isLoading: loading,
      hasError: false,
      isStreaming: false,
      isRevealing: false,
      isCheatRevealing: false,
      dailyCalories: 0,
      dailyProtein: 0,
      dailyCarbs: 0,
      dailyFat: 0,
      hasFailedAttempt: false,
      isEmpty: ids.isEmpty,
      hasLiveTail: false,
      showPartialDayNotice: false,
    );

void main() {
  test('the meals a day opens with do not arrive', () {
    final arrivals =
        FeedArrivals()
          ..track(_day('2026-01-02', [], loading: true))
          ..track(_day('2026-01-02', ['a', 'b']));
    expect(arrivals.take('a'), isFalse);
    expect(arrivals.take('b'), isFalse);
  });

  test('a meal added to the day on screen arrives once', () {
    final arrivals =
        FeedArrivals()
          ..track(_day('2026-01-02', []))
          ..track(_day('2026-01-02', ['a']));
    expect(arrivals.take('a'), isTrue);
    expect(arrivals.take('a'), isFalse);
  });

  test('a meal brought back by undo arrives again', () {
    final arrivals =
        FeedArrivals()
          ..track(_day('2026-01-02', ['a', 'b']))
          ..track(_day('2026-01-02', ['a']))
          ..track(_day('2026-01-02', ['a', 'b']));
    expect(arrivals.take('b'), isTrue);
  });

  test('paging to another day is not an arrival', () {
    final arrivals =
        FeedArrivals()
          ..track(_day('2026-01-02', ['a']))
          ..track(_day('2026-01-01', [], loading: true))
          ..track(_day('2026-01-01', ['c']));
    expect(arrivals.take('c'), isFalse);
  });
}
