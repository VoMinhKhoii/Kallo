import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/nutrition/providers/nutrition_overview_provider.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

class _Api extends ApiClient {
  final overviewPaths = <String>[];
  Future<Map<String, dynamic>> Function() overview =
      () async => throw StateError('unset');
  String tier = 'free';

  @override
  Future<T> get<T>(String path) async {
    if (path.startsWith('/api/v1/account/entitlements')) {
      return {
            'tier': tier,
            'purchasesEnabled': true,
            'isLifetime': tier == 'premium',
            'willRenew': false,
            'hasActiveSubscription': false,
            'features': <String, dynamic>{},
          }
          as T;
    }
    overviewPaths.add(path);
    return await overview() as T;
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

Session _session(String userId) => Session(
  accessToken: 'token',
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
  NutritionRangeInput range = NutritionRangeInput.d7,
  NutritionDayScope scope = NutritionDayScope.complete,
}) => (userId: userId, range: range, scope: scope, weekStart: 1);

void main() {
  late ProviderContainer container;
  late _Api api;

  Future<void> settle() async {
    for (var i = 0; i < 5; i++) {
      await container.pump();
    }
  }

  Future<NutritionOverviewArg> load(String owner) async {
    api = _Api()..overview = () async => _overview(1);
    container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => _session(owner)),
      ],
    );
    addTearDown(container.dispose);
    final arg = _arg(owner);
    container.listen(nutritionOverviewProvider(arg), (_, __) {});
    await container.read(nutritionOverviewProvider(arg).future);
    await settle();
    return arg;
  }

  test('a failed refresh of the same selection keeps its overview', () async {
    final arg = await load('recovery-same');
    final provider = nutritionOverviewProvider(arg);
    final original = container.read(provider).requireValue;

    api.overview = () async => throw StateError('offline');
    expect(await container.read(provider.notifier).refetch(), isFalse);

    final failed = container.read(provider);
    expect(failed.hasError, isTrue);
    expect(usableOverview(arg, failed), same(original));

    api.overview = () async => _overview(2);
    expect(await container.read(provider.notifier).refetch(), isTrue);
    final recovered = container.read(provider);
    expect(recovered.hasError, isFalse);
    expect(usableOverview(arg, recovered)?.loggedDays, 2);
  });

  test('a failed range switch never shows the account-level seed', () async {
    await load('recovery-range');
    final held = Completer<Map<String, dynamic>>();
    api.overview = () => held.future;
    final next = _arg('recovery-range', range: NutritionRangeInput.d30);
    final provider = nutritionOverviewProvider(next);
    container.listen(provider, (_, __) {});

    final seeded = container.read(provider);
    expect(seeded.valueOrNull?.loggedDays, 1);
    expect(usableOverview(next, seeded)?.loggedDays, 1);

    held.completeError(StateError('offline'));
    await settle();

    final failed = container.read(provider);
    expect(failed.hasError, isTrue);
    expect(failed.valueOrNull?.loggedDays, 1);
    expect(usableOverview(next, failed), isNull);
    expect(api.overviewPaths.last, contains('range=30d'));
  });

  test('a failed day-scope switch never shows the other scope', () async {
    await load('recovery-scope');
    api.overview = () async => throw StateError('offline');
    final next = _arg('recovery-scope', scope: NutritionDayScope.all);
    final provider = nutritionOverviewProvider(next);
    container.listen(provider, (_, __) {});

    await settle();

    expect(container.read(provider).hasError, isTrue);

    expect(usableOverview(next, container.read(provider)), isNull);
    expect(api.overviewPaths.last, contains('days=all'));
  });

  test('a refresh that says access is gone drops the overview', () async {
    final arg = await load('recovery-auth');
    final provider = nutritionOverviewProvider(arg);
    api.overview = () async => throw ApiError('FORBIDDEN', 403, false, 'no');

    expect(await container.read(provider.notifier).refetch(), isFalse);

    expect(container.read(provider).hasValue, isTrue);
    expect(usableOverview(arg, container.read(provider)), isNull);
  });

  test('a tier change does not resurrect the old tier on failure', () async {
    final arg = await load('recovery-tier');
    final provider = nutritionOverviewProvider(arg);
    api.overview = () async => throw StateError('offline');
    api.tier = 'premium';

    await container
        .read(entitlementsProvider('recovery-tier').notifier)
        .refresh();
    await settle();

    final failed = container.read(provider);
    expect(failed.hasError, isTrue);
    expect(usableOverview(arg, failed), isNull);
  });
}
