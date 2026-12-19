import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/days/held_removals_provider.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/logic/feed/meal_actions.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../l10n_test_loader.dart';
import '../../circle/circle_feed_test_support.dart';

const _date = '2026-12-17';

const _lunch = PersistedMeal(
  id: 'lunch-1',
  rawInput: 'Grilled chicken rice',
  loggedAt: '2026-12-17T05:00:00.000Z',
  nutrition: MealNutrition(
    caloriesKcal: 628,
    proteinG: 40,
    carbohydrateG: 70,
    fatG: 18,
  ),
  mealItemGroups: [],
);

Map<String, dynamic> _day({required bool withLunch}) => {
  'persistedMeals': [
    if (withLunch)
      {
        'id': _lunch.id,
        'rawInput': _lunch.rawInput,
        'loggedAt': _lunch.loggedAt,
        'nutrition': {
          'caloriesKcal': 628,
          'proteinG': 40,
          'carbohydrateG': 70,
          'fatG': 18,
        },
      },
  ],
  'pendingConfirmations': <dynamic>[],
};

final _account = StateProvider<String?>((_) => 'me');

class _Harness {
  _Harness(this.api);

  final FakeApiClient api;
  late ProviderContainer container;
  late FeedMealActions actions;
  final List<String> events = [];

  List<Request> get deletes =>
      api.requests.where((r) => r.method == 'DELETE').toList();

  List<Request> get dayReads =>
      api.requests
          .where((r) => r.path.startsWith('/api/v1/logging/day'))
          .toList();

  Set<String> get held => container.read(heldMealRemovalsProvider);
}

Future<_Harness> _pump(
  WidgetTester tester,
  FutureOr<Object?> Function(Request request) handler,
) async {
  final harness = _Harness(FakeApiClient(handler));
  await tester.pumpWidget(
    EasyLocalization(
      supportedLocales: const [Locale('en')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('en'),
      assetLoader: const FsL10nLoader(),
      child: ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(harness.api),
          signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
        ],
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: Consumer(
                    builder: (context, ref, _) {
                      harness.container = ProviderScope.containerOf(
                        context,
                        listen: false,
                      );
                      ref.watch(
                        loggingDayProvider(const LoggingDayArgs('me', _date)),
                      );
                      harness.actions = FeedMealActions(
                        context: context,
                        ref: ref,
                        userId: 'me',
                        date: _date,
                        onHoldRemoval: (id) => harness.events.add('hold:$id'),
                        onReleaseRemoval:
                            (id) => harness.events.add('release:$id'),
                      );
                      return const SizedBox.shrink();
                    },
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return harness;
}

Future<void> _expireUndo(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(seconds: 6));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  group('board 34: a refetch during Undo', () {
    testWidgets('keeps lunch held, and Undo restores it once with no delete', (
      tester,
    ) async {
      final h = await _pump(tester, (r) => _day(withLunch: true));

      h.actions.remove(_lunch);
      await tester.pump();
      await h.container
          .read(loggingDayProvider(const LoggingDayArgs('me', _date)).notifier)
          .refresh();
      await tester.pump(const Duration(seconds: 2));

      expect(h.held, {_lunch.id});
      expect(h.events, ['hold:${_lunch.id}']);

      await tester.tap(find.text('Undo'));
      await _expireUndo(tester);

      expect(h.deletes, isEmpty);
      expect(h.held, isEmpty);
      expect(h.events, ['hold:${_lunch.id}', 'release:${_lunch.id}']);
    });

    testWidgets('a successful delete refetches the day before releasing', (
      tester,
    ) async {
      var deleted = false;
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') {
          deleted = true;
          return <String, dynamic>{};
        }
        return _day(withLunch: !deleted);
      });

      h.actions.remove(_lunch);
      await tester.pump();
      await h.container
          .read(loggingDayProvider(const LoggingDayArgs('me', _date)).notifier)
          .refresh();
      final readsBeforeDelete = h.dayReads.length;
      await _expireUndo(tester);

      expect(h.deletes.map((r) => r.path), ['/api/v1/meals/${_lunch.id}']);
      expect(h.dayReads.length, greaterThan(readsBeforeDelete));
      final day =
          h.container
              .read(loggingDayProvider(const LoggingDayArgs('me', _date)))
              .requireValue;
      expect(day.persistedMeals, isEmpty);
      expect(h.held, isEmpty);
      expect(h.events.last, 'release:${_lunch.id}');
      expect(find.text('Couldn’t remove this meal.'), findsNothing);
    });
  });

  group('board 35: the removal fails', () {
    testWidgets('a rejected delete restores lunch once with one toast', (
      tester,
    ) async {
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') {
          throw ApiError('VALIDATION_FAILED', 400, false, 'Raw server text');
        }
        return _day(withLunch: true);
      });
      final readsBefore = h.dayReads.length;

      h.actions.remove(_lunch);
      await _expireUndo(tester);

      expect(h.deletes, hasLength(1));
      expect(h.events, ['hold:${_lunch.id}', 'release:${_lunch.id}']);
      expect(h.held, isEmpty);
      expect(find.text('Couldn’t remove this meal.'), findsOneWidget);
      expect(find.text('Raw server text'), findsNothing);
      expect(find.text('Something went wrong'), findsNothing);
      expect(h.dayReads.length - readsBefore, lessThanOrEqualTo(1));
    });

    testWidgets(
      'a lost response checks the day and restores if lunch is there',
      (tester) async {
        final h = await _pump(tester, (r) {
          if (r.method == 'DELETE') throw Exception('connection dropped');
          return _day(withLunch: true);
        });
        final readsBefore = h.dayReads.length;

        h.actions.remove(_lunch);
        await _expireUndo(tester);

        expect(h.dayReads.length, greaterThan(readsBefore));
        expect(h.events, ['hold:${_lunch.id}', 'release:${_lunch.id}']);
        expect(find.text('Couldn’t remove this meal.'), findsOneWidget);
      },
    );

    testWidgets('a lost response that did remove lunch is not a failure', (
      tester,
    ) async {
      var deleteSent = false;
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') {
          deleteSent = true;
          throw ApiError('INTERNAL', 503, true, 'Service unavailable');
        }
        return _day(withLunch: !deleteSent);
      });

      h.actions.remove(_lunch);
      await _expireUndo(tester);

      expect(h.deletes, hasLength(1));
      expect(find.text('Couldn’t remove this meal.'), findsNothing);
      expect(h.held, isEmpty);
      final day =
          h.container
              .read(loggingDayProvider(const LoggingDayArgs('me', _date)))
              .requireValue;
      expect(day.persistedMeals, isEmpty);
    });

    testWidgets('a 401 restores lunch without a toast or a day check', (
      tester,
    ) async {
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') {
          throw ApiError('NOT_AUTHENTICATED', 401, false, 'Not signed in');
        }
        return _day(withLunch: true);
      });

      h.actions.remove(_lunch);
      await _expireUndo(tester);

      expect(h.events, ['hold:${_lunch.id}', 'release:${_lunch.id}']);
      expect(find.text('Couldn’t remove this meal.'), findsNothing);
    });

    testWidgets('changing accounts during Undo cancels the delete', (
      tester,
    ) async {
      var deletes = 0;
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') deletes++;
        return _day(withLunch: true);
      });
      h.actions.remove(_lunch);
      h.container.read(_account.notifier).state = 'someone-else';
      await _expireUndo(tester);
      expect(h.held, isEmpty);
      expect(deletes, 0);
      expect(find.text('Couldn’t remove this meal.'), findsNothing);
    });

    testWidgets('an account switch during the check stays silent', (
      tester,
    ) async {
      final read = Completer<Map<String, dynamic>>();
      var deleteSent = false;
      final h = await _pump(tester, (r) {
        if (r.method == 'DELETE') {
          deleteSent = true;
          throw Exception('connection dropped');
        }
        return deleteSent ? read.future : _day(withLunch: true);
      });

      h.actions.remove(_lunch);
      await tester.pump();
      await tester.pump(const Duration(seconds: 6));
      h.container.read(_account.notifier).state = 'someone-else';
      read.complete(_day(withLunch: true));
      await tester.pumpAndSettle();

      expect(h.held, isEmpty);
      expect(find.text('Couldn’t remove this meal.'), findsNothing);
    });
  });
}
