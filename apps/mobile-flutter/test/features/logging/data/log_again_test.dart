import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/data/mutations/log_again_attempts.dart';
import 'package:kallo_mobile/features/logging/data/mutations/persisted_meal_mutations.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../l10n_test_loader.dart';
import '../../circle/circle_feed_test_support.dart';

const _date = '2026-12-17';
const _source = 'lunch-1';

Map<String, dynamic> _meal(String id) => {
  'id': id,
  'rawInput': 'Grilled chicken rice',
  'loggedAt': '2026-12-17T08:01:00.000Z',
  'nutrition': {
    'caloriesKcal': 628,
    'proteinG': 40,
    'carbohydrateG': 70,
    'fatG': 18,
  },
};

Map<String, dynamic> _day(Iterable<String> ids) => {
  'persistedMeals': [for (final id in ids) _meal(id)],
  'pendingConfirmations': <dynamic>[],
};

class _Harness {
  _Harness(this.api);

  final FakeApiClient api;
  late BuildContext context;
  late ProviderContainer container;

  List<Request> get posts =>
      api.requests.where((r) => r.method == 'POST').toList();

  List<String> get postedIds => [
    for (final r in posts)
      (r.body as Map<String, dynamic>)['newMealId'] as String,
  ];

  List<Request> get dayReads =>
      api.requests
          .where((r) => r.path.startsWith('/api/v1/logging/day'))
          .toList();

  Future<void> logAgain() =>
      logMealAgain(context, userId: 'me', date: _date, mealId: _source);

  bool get busy => container.read(logAgainBusyProvider(_source));

  Map<LogAgainKey, LogAgainAttempt> get attempts =>
      container.read(logAgainAttemptsProvider);
}

Future<_Harness> _pump(
  WidgetTester tester,
  FutureOr<Object?> Function(Request request) handler,
) async {
  final h = _Harness(FakeApiClient(handler));
  await tester.pumpWidget(
    EasyLocalization(
      supportedLocales: const [Locale('en')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('en'),
      assetLoader: const FsL10nLoader(),
      child: ProviderScope(
        overrides: [
          apiClientProvider.overrideWithValue(h.api),
          signedInUserIdProvider.overrideWithValue('me'),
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
                      ref.watch(
                        loggingDayProvider(const LoggingDayArgs('me', _date)),
                      );
                      h.context = context;
                      h.container = ProviderScope.containerOf(
                        context,
                        listen: false,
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
  return h;
}

const _saved = 'Meal saved';
const _failed = 'Couldn’t log this meal again.';
const _unconfirmed = 'Couldn’t confirm the save.';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('a second tap during a delayed response posts nothing', (
    tester,
  ) async {
    final response = Completer<Map<String, dynamic>>();
    final stored = <String>[];
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        stored.add((r.body as Map<String, dynamic>)['newMealId'] as String);
        return response.future;
      }
      return _day([_source, ...stored]);
    });

    final first = h.logAgain();
    await tester.pump();
    expect(h.busy, isTrue);
    await h.logAgain();
    await tester.pump();
    expect(h.posts, hasLength(1));

    response.completeError(Exception('connection dropped'));
    await first;
    await tester.pumpAndSettle();

    expect(h.posts, hasLength(1));
    expect(find.text(_saved), findsOneWidget);
    expect(find.text(_failed), findsNothing);
    expect(h.busy, isFalse);
    expect(h.attempts, isEmpty);
  });

  testWidgets('a lost response confirmed by the exact new id counts once', (
    tester,
  ) async {
    final stored = <String>[];
    var dayReadsAfterPost = 0;
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        stored.add((r.body as Map<String, dynamic>)['newMealId'] as String);
        throw ApiError('INTERNAL', 502, true, 'Bad gateway');
      }
      if (stored.isNotEmpty) dayReadsAfterPost++;
      return _day([_source, 'copy-from-yesterday', ...stored]);
    });

    await h.logAgain();
    await tester.pumpAndSettle();

    expect(h.posts, hasLength(1));
    expect(dayReadsAfterPost, 2);
    expect(find.text(_saved), findsOneWidget);
    expect(h.attempts, isEmpty);
  });

  testWidgets('an unresolved attempt keeps its id for a manual retry', (
    tester,
  ) async {
    var mode = 'unreachable';
    final stored = <String>{};
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        final id = (r.body as Map<String, dynamic>)['newMealId'] as String;
        if (mode == 'unreachable') throw Exception('offline');
        if (stored.contains(id)) {
          throw ApiError('CONFLICT', 409, false, 'Duplicate key');
        }
        stored.add(id);
        throw ApiError('INTERNAL', 503, true, 'Unavailable');
      }
      if (mode == 'unreachable') throw Exception('offline');
      return _day([_source, ...stored]);
    });

    await h.logAgain();
    await tester.pumpAndSettle();
    expect(find.text(_unconfirmed), findsOneWidget);
    expect(find.text(_saved), findsNothing);
    expect(h.busy, isFalse);
    final kept = h.attempts.values.single.newMealId;
    expect(h.postedIds, [kept]);

    await tester.pump(const Duration(seconds: 3));
    mode = 'online';
    await h.logAgain();
    await tester.pumpAndSettle();
    expect(h.postedIds, [kept, kept]);
    expect(find.text(_saved), findsOneWidget);
    expect(h.attempts, isEmpty);
  });

  testWidgets('a 409 alone is not success without the exact id', (
    tester,
  ) async {
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        throw ApiError('CONFLICT', 409, false, 'Duplicate key');
      }
      return _day([_source, 'some-other-copy']);
    });

    await h.logAgain();
    await tester.pumpAndSettle();

    expect(find.text(_saved), findsNothing);
    expect(find.text(_failed), findsOneWidget);
    final kept = h.attempts.values.single.newMealId;

    await tester.pump(const Duration(seconds: 3));
    await h.logAgain();
    await tester.pumpAndSettle();
    expect(h.postedIds, [kept, kept]);
    expect(find.text(_saved), findsNothing);
  });

  testWidgets('a definite rejection clears the id and skips the day check', (
    tester,
  ) async {
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        throw ApiError('VALIDATION_FAILED', 400, false, 'Raw server text');
      }
      return _day([_source]);
    });
    final readsBefore = h.dayReads.length;

    await h.logAgain();
    await tester.pumpAndSettle();

    expect(h.dayReads, hasLength(readsBefore));
    expect(find.text(_failed), findsOneWidget);
    expect(find.text('Raw server text'), findsNothing);
    expect(h.attempts, isEmpty);
  });

  testWidgets('a later intentional Log again mints a new id', (tester) async {
    final stored = <String>[];
    final h = await _pump(tester, (r) {
      if (r.method == 'POST') {
        stored.add((r.body as Map<String, dynamic>)['newMealId'] as String);
        return <String, dynamic>{};
      }
      return _day([_source, ...stored]);
    });

    await h.logAgain();
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 3));
    await h.logAgain();
    await tester.pumpAndSettle();

    expect(h.postedIds, hasLength(2));
    expect(h.postedIds.toSet(), hasLength(2));
  });
}
