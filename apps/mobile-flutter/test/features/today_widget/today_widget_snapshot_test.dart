import 'dart:ui';

import 'package:easy_localization/easy_localization.dart';
// `Localization` and `Translations` are not on the umbrella export.
import 'package:easy_localization/src/localization.dart';
import 'package:easy_localization/src/translations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/today_widget/logic/today_widget_snapshot.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';

import '../../l10n_test_loader.dart';

TodayWidgetMeal _meal(
  String id,
  String loggedAt, {
  String text = 'phở bò',
  double? kcal = 400,
  double? protein = 20,
  double? carbs = 50,
  double? fat = 10,
}) => (
  loggedAt: loggedAt,
  rawInput: text,
  kcal: kcal,
  protein: protein,
  carbs: carbs,
  fat: fat,
);

const _profile = LoggingProfile(
  userId: 'u1',
  calorieTarget: 1932,
  proteinTargetG: 145,
  carbsTargetG: 169,
  fatTargetG: 75,
);

Future<void> _load(String code) async {
  final locale = Locale(code);
  final map = await const FsL10nLoader().load('assets/l10n', locale);
  Localization.load(locale, translations: Translations(map));
}

void main() {
  setUpAll(() => _load('en'));

  Map<String, Object?> build(
    List<TodayWidgetMeal> meals, {
    String locale = 'en',
    String? country,
    LoggingProfile profile = _profile,
    DateTime? staleSince,
  }) => todayWidgetSnapshot(
    date: '2026-11-04',
    locale: locale,
    regional: Regional.resolve(locale, country),
    profile: profile,
    meals: meals,
    staleSince: staleSince,
    tr: tr,
  );

  test('only a cutting goal puts remaining calories first', () {
    for (final goal in ['cutting', 'bulking', 'maintaining', null]) {
      final profile = LoggingProfile.fromProfileRow('u1', {'goal': goal});
      final day = build([
        _meal('a', '2026-11-04T01:12:00Z', kcal: 700),
      ], profile: profile);
      expect(day['showRemaining'], goal == 'cutting', reason: '$goal');
      expect((day['eaten']! as Map)['kcal'], 700);
    }
  });

  test('totals add the rounded figure each saved meal shows', () {
    final snapshot = build([
      _meal('a', '2026-11-04T01:12:00Z', kcal: 380.4, protein: 16.4),
      _meal('b', '2026-11-04T02:40:00Z', kcal: 89.8, protein: 0.4),
    ]);
    expect(snapshot['eaten'], {
      'kcal': 470,
      'protein': 16,
      'carbs': 100,
      'fat': 20,
    });
    expect(snapshot['target'], {
      'kcal': 1932,
      'protein': 145,
      'carbs': 169,
      'fat': 75,
    });
    expect(snapshot['floors'], isEmpty);
    expect(snapshot['signedIn'], isTrue);
  });

  test('an unknown value counts what is known and marks a floor', () {
    final snapshot = build([
      _meal('a', '2026-11-04T01:00:00Z'),
      _meal('b', '2026-11-04T02:00:00Z', kcal: null, fat: null),
    ]);
    expect((snapshot['eaten']! as Map)['kcal'], 400);
    expect(snapshot['floors'], ['kcal', 'fat']);
    // The meal itself says so in the app's own words, never as 0 kcal.
    final meals = snapshot['meals']! as List;
    expect((meals[1] as Map)['kcal'], 'N/A');
  });

  test(
    'meals run oldest first, on the chosen clock with the locale grouping',
    () {
      final first = DateTime(2026, 11, 4, 8, 12).toUtc().toIso8601String();
      final second = DateTime(2026, 11, 4, 12, 40).toUtc().toIso8601String();
      final snapshot = build([
        _meal('late', second, text: 'chicken rice bowl', kcal: 1863),
        _meal('early', first, text: 'Oats with banana', kcal: 380),
      ]);
      expect(snapshot['meals'], [
        {
          'time': '8:12\u00a0AM',
          'text': 'Oats with banana',
          'kcal': '380 kcal',
        },
        // Capitalised at render, as MealBlock does; the raw input stays intact.
        {
          'time': '12:40\u00a0PM',
          'text': 'Chicken rice bowl',
          'kcal': '1,863 kcal',
        },
      ]);
    },
  );

  test(
    'Vietnamese: the time and the grouping follow the app language',
    () async {
      await _load('vi');
      addTearDown(() => _load('en'));
      final at = DateTime(2026, 11, 4, 8, 12).toUtc().toIso8601String();
      final snapshot = build([_meal('a', at, kcal: 1863)], locale: 'vi');
      final meal = (snapshot['meals']! as List).single as Map;
      expect(meal['time'], '08:12');
      expect(meal['kcal'], '1.863 kcal');
      final copy = snapshot['copy']! as Map;
      expect(copy['kcalEaten'], 'Kcal đã ghi');
      expect(copy['kcalRemaining'], 'Kcal còn lại');
      expect(copy['remainingShort'], 'Còn lại');
      expect(copy['loggedOfTarget'], 'Đã ghi {logged}/{target}');
      expect(copy['leftOfTarget'], 'Còn {left}/{target}');
      expect(copy['fat'], 'Chất béo');
      expect(copy['open'], 'Mở Kallo');
      expect(copy['refresh'], 'Mở Kallo để cập nhật hôm nay.');
      expect(copy['lastUpdated'], 'Cập nhật lúc {time}');
      expect(copy['empty'], 'Chưa ghi bữa ăn nào.');
      expect(copy['goal'], 'Mục tiêu {target}');
    },
  );

  test('the copy keeps its placeholders for the widget to fill', () {
    final copy = build(const [])['copy']! as Map;
    expect(copy, {
      'kcalEaten': 'Kcal eaten',
      'eatenShort': 'Eaten',
      'kcalRemaining': 'Kcal left',
      'remainingShort': 'Left',
      'loggedOfTarget': 'Ate {logged}/{target}',
      'leftOfTarget': '{left}/{target} left',
      'overTargetBy': '{over} over {target}',
      'fraction': '{logged}/{target}',
      'protein': 'Protein',
      'carbs': 'Carbs',
      'fat': 'Fat',
      'signedOut': 'Sign in to track',
      'open': 'Open Kallo',
      'refresh': 'Open Kallo to refresh your day.',
      'lastUpdated': 'Last updated {time}',
      'empty': 'No meals logged yet.',
      'goal': 'Goal {target}',
    });
  });

  test('a nutrient no meal reports is unknown, not a floor', () {
    final snapshot = build([
      _meal('a', '2026-11-04T01:00:00Z', kcal: null, fat: null),
      _meal('b', '2026-11-04T02:00:00Z', kcal: null, fat: 8),
    ]);
    expect(snapshot['unknown'], ['kcal']);
    expect(snapshot['floors'], ['fat']);
    expect((snapshot['eaten']! as Map)['kcal'], 0);
    expect((snapshot['target']! as Map)['kcal'], 1932);
  });

  test('a reported zero stays a known zero', () {
    final snapshot = build([
      _meal('a', '2026-11-04T01:00:00Z', kcal: 0, protein: 0, carbs: 0, fat: 0),
    ]);
    expect(snapshot['unknown'], isEmpty);
    expect(snapshot['floors'], isEmpty);
    expect(snapshot['empty'], isFalse);
  });

  test('the date order and the clock follow the country', () {
    final at = DateTime(2026, 11, 4, 19, 5).toUtc().toIso8601String();
    final us = build([_meal('a', at)], country: 'United States');
    final uk = build([_meal('a', at)], country: 'United Kingdom');
    String timeOf(Map<String, Object?> s) =>
        ((s['meals']! as List).single as Map)['time'] as String;
    expect((us['monthFirst'], timeOf(us)), (true, '7:05\u00a0PM'));
    expect((uk['monthFirst'], timeOf(uk)), (false, '19:05'));
  });

  test('a day with no meals is empty and keeps its targets', () {
    final snapshot = build(const []);
    expect(snapshot['v'], 3);
    expect(snapshot['empty'], isTrue);
    expect(snapshot['waiting'], isFalse);
    expect(snapshot['unknown'], isEmpty);
    expect(snapshot['floors'], isEmpty);
    expect(snapshot['staleAt'], '');
    expect((snapshot['target']! as Map)['kcal'], 1932);
  });

  test('staleAt is the local time of a reading from the same day', () {
    final sameDay = DateTime(2026, 11, 4, 12, 40);
    expect(build(const [], staleSince: sameDay)['staleAt'], '12:40\u00a0PM');
    expect(
      build(const [], staleSince: sameDay.toUtc())['staleAt'],
      '12:40\u00a0PM',
    );
    expect(
      build(const [], staleSince: DateTime(2026, 11, 4, 8, 5))['staleAt'],
      '8:05\u00a0AM',
    );
    expect(
      build(const [], staleSince: DateTime(2026, 11, 5, 0, 10))['staleAt'],
      '',
    );
  });

  test('waiting is anonymous and carries no day', () {
    final waiting = todayWidgetWaiting(
      date: '2026-11-04',
      locale: 'en',
      regional: Regional.resolve('en'),
      tr: tr,
    );
    final signedOut = todayWidgetSignedOut(
      date: '2026-11-04',
      locale: 'en',
      regional: Regional.resolve('en'),
      tr: tr,
    );
    expect(waiting['waiting'], isTrue);
    expect(waiting['showRemaining'], isFalse);
    expect(signedOut['waiting'], isFalse);
    expect({...waiting, 'waiting': false}, signedOut);
    expect(waiting.keys.toSet(), build(const []).keys.toSet());
  });

  test('signed out carries no day at all', () {
    final snapshot = todayWidgetSignedOut(
      date: '2026-11-04',
      locale: 'en',
      regional: Regional.resolve('en'),
      tr: tr,
    );
    expect(snapshot['signedIn'], isFalse);
    expect(snapshot['showRemaining'], isFalse);
    expect(snapshot['meals'], isEmpty);
    expect(snapshot['eaten'], {'kcal': 0, 'protein': 0, 'carbs': 0, 'fat': 0});
    expect(snapshot['target'], {'kcal': 0, 'protein': 0, 'carbs': 0, 'fat': 0});
    expect((snapshot['copy']! as Map)['signedOut'], 'Sign in to track');
  });
}
