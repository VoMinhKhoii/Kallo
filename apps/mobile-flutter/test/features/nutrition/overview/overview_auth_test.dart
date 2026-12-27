import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/nutrition/providers/nutrition_overview_provider.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _CountingApi extends ApiClient {
  var overviewCalls = 0;
  Future<Map<String, dynamic>>? response;

  Completer<Map<String, dynamic>> hold() {
    final pending = Completer<Map<String, dynamic>>();
    response = pending.future;
    return pending;
  }

  @override
  Future<T> get<T>(String path) async {
    if (path.startsWith('/api/v1/nutrition/overview')) {
      overviewCalls += 1;
      final result = response;
      if (result != null) return await result as T;
    }
    throw ApiError('UNAVAILABLE', 503, false, path);
  }
}

Map<String, dynamic> _overview(int loggedDays) => {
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
  'daySeries': {'unit': 'day', 'series': []},
};

Session _session(String userId, {String token = 'token'}) => Session(
  accessToken: token,
  tokenType: 'bearer',
  user: User(
    id: userId,
    appMetadata: const {},
    userMetadata: const {},
    aud: 'authenticated',
    createdAt: '2026-08-01T00:00:00.000Z',
  ),
);

NutritionOverviewArg _arg(
  String userId, {
  NutritionDayScope scope = NutritionDayScope.complete,
}) => (
  userId: userId,
  range: NutritionRangeInput.d7,
  scope: scope,
  weekStart: 1,
);

void main() {
  test(
    'signing out while the Nutrition tab listens makes no request',
    () async {
      final api = _CountingApi();
      final userId = StateProvider<String?>((ref) => 'user-a');
      final container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          signedInUserIdProvider.overrideWith((ref) => ref.watch(userId)),
        ],
      );
      addTearDown(container.dispose);
      // The tab stays mounted until the router swaps the shell out.
      final provider = nutritionOverviewProvider(_arg('user-a'));
      container.listen(provider, (_, __) {});

      await expectLater(
        container.read(provider.future),
        throwsA(isA<ApiError>()),
      );
      // The first load also refetches once when the plan tier resolves; let
      // that settle and count from there.
      for (var i = 0; i < 5; i++) {
        await container.pump();
      }
      final signedIn = api.overviewCalls;
      expect(signedIn, greaterThan(0));

      container.read(userId.notifier).state = null;
      await container.pump();
      await expectLater(
        container.read(provider.future),
        throwsA(
          isA<ApiError>().having((e) => e.code, 'code', 'NOT_AUTHENTICATED'),
        ),
      );
      expect(await container.read(provider.notifier).refetch(), isFalse);
      expect(
        api.overviewCalls,
        signedIn,
        reason: 'no request without a session',
      );

      container.read(userId.notifier).state = 'user-a';
      await container.pump();
      await expectLater(
        container.read(provider.future),
        throwsA(isA<ApiError>()),
      );
      expect(
        api.overviewCalls,
        greaterThan(signedIn),
        reason: 'signing back in fetches again',
      );
    },
  );

  final session = StateProvider<Session?>((ref) => null);
  late ProviderContainer container;
  late _CountingApi api;

  Future<NutritionOverviewNotifier> load(String owner) async {
    api = _CountingApi()..response = Future.value(_overview(1));
    container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => ref.watch(session)),
      ],
    );
    addTearDown(container.dispose);
    container.read(session.notifier).state = _session(owner);
    final provider = nutritionOverviewProvider(_arg(owner));
    container.listen(provider, (_, __) {});
    await container.read(provider.future);
    return container.read(provider.notifier);
  }

  test('a late refresh cannot replace or seed the next account', () async {
    final first = await load('late-a');
    final held = api.hold();
    final refresh = first.refetch();
    api.response = Future.value(_overview(2));
    container.read(session.notifier).state = _session('late-b');
    final second = nutritionOverviewProvider(_arg('late-b'));
    expect((await container.read(second.future)).loggedDays, 2);

    held.complete(_overview(3));
    final accepted = await refresh;
    final nextScope = nutritionOverviewProvider(
      _arg('late-b', scope: NutritionDayScope.all),
    );
    final pending = api.hold();
    final seed = container.read(nextScope).valueOrNull;
    pending.complete(_overview(4));
    expect(seed?.loggedDays, 2);
    expect(container.read(second).requireValue.loggedDays, 2);
    expect(accepted, isFalse);
  });

  test('a switch never carries data into loading or failure', () async {
    await load('switch-a');
    final held = api.hold();
    container.read(session.notifier).state = _session('switch-b');
    final second = nutritionOverviewProvider(_arg('switch-b'));
    final loading = container.read(second);
    final failure = expectLater(
      container.read(second.future),
      throwsStateError,
    );
    held.completeError(StateError('offline'));
    await failure;
    final failed = container.read(second);
    expect(loading.isLoading, isTrue);
    expect(failed.hasError, isTrue);
    expect([loading.hasValue, failed.hasValue], [false, false]);
  });

  test('an old notifier cannot refresh as another account', () async {
    final first = await load('stale-a');
    final calls = api.overviewCalls;
    container.read(session.notifier).state = _session('stale-b');
    await container.pump();
    final refreshed = await first.refetch();
    expect(api.overviewCalls, calls);
    expect(refreshed, isFalse);
  });

  test('a refresh is discarded even if its owner signs back in', () async {
    final first = await load('return-a');
    final provider = nutritionOverviewProvider(_arg('return-a'));
    final held = api.hold();
    final refresh = first.refetch();
    container.read(session.notifier).state = _session('return-b');
    await expectLater(
      container.read(provider.future),
      throwsA(isA<ApiError>()),
    );

    final reloading = api.hold();
    container.read(session.notifier).state = _session('return-a');
    expect(container.read(provider).requireValue.loggedDays, 1);
    held.complete(_overview(3));
    final accepted = await refresh;
    final visible = container.read(provider).requireValue;
    reloading.complete(_overview(2));
    expect(accepted, isFalse);
    expect(visible.loggedDays, 1);
  });

  test('a late failure cannot restore the previous account', () async {
    final first = await load('failure-a');
    final held = api.hold();
    final refresh = first.refetch();
    api.response = Future.value(_overview(2));
    container.read(session.notifier).state = _session('failure-b');
    final second = nutritionOverviewProvider(_arg('failure-b'));
    await container.read(second.future);
    final previous = nutritionOverviewProvider(_arg('failure-a'));
    await expectLater(
      container.read(previous.future),
      throwsA(
        isA<ApiError>().having((e) => e.code, 'code', 'NOT_AUTHENTICATED'),
      ),
    );
    final authError = container.read(previous).error;
    held.completeError(StateError('offline'));
    expect(await refresh, isFalse);
    expect(container.read(previous).error, same(authError));
    expect(container.read(second).requireValue.loggedDays, 2);
  });

  test(
    'same account keeps its overview through token refresh and failure',
    () async {
      final notifier = await load('same');
      final provider = nutritionOverviewProvider(_arg('same'));
      final original = container.read(provider).requireValue;
      final calls = api.overviewCalls;
      container.read(session.notifier).state = _session('same', token: 'new');
      await container.pump();
      expect(api.overviewCalls, calls);

      final held = api.hold();
      final refresh = notifier.refetch();
      expect(container.read(provider).isLoading, isTrue);
      expect(container.read(provider).valueOrNull, same(original));
      held.completeError(StateError('offline'));
      expect(await refresh, isFalse);
      expect(container.read(provider).hasError, isTrue);
      expect(container.read(provider).valueOrNull, same(original));

      api.response = Future.value(_overview(2));
      expect(await notifier.refetch(), isTrue);
      expect(container.read(provider).requireValue.loggedDays, 2);
    },
  );
}
