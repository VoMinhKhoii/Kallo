import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/skipped_days.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import 'progress_fixtures.dart';
import 'progress_harness.dart';

void main() {
  late MarkingApi api;
  late ProviderContainer scope;
  late int homeReads;

  setUp(() {
    api = MarkingApi();
    homeReads = 0;
    scope = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        dashboardBundleProvider.overrideWith((ref, args) {
          homeReads++;
          return Future.error(StateError('no bundle in this test'));
        }),
      ],
    );
    addTearDown(scope.dispose);
    scope.listen(dashboardBundleProvider(progressArgs), (_, __) {});
  });

  Set<String> skipped() => scope.read(skippedDaysProvider('u1'));

  test(
    'a skip reads Home again, and the older days only when it is old',
    () async {
      final older = scope.read(olderDaysProvider);
      expect(
        await skipDay(scope, args: progressArgs, date: progressToday),
        isTrue,
      );
      await scope.pump();
      expect(homeReads, 2);
      expect(scope.read(olderDaysProvider), same(older));

      expect(
        await skipDay(scope, args: progressArgs, date: '2026-01-05'),
        isTrue,
      );
      expect(scope.read(olderDaysProvider), isNot(same(older)));
      expect(skipped(), {progressToday, '2026-01-05'});
      expect(scope.read(skippedDaysProvider('u2')), isEmpty);
    },
  );

  test('a refused skip leaves the other days alone', () async {
    await skipDay(scope, args: progressArgs, date: '2026-11-22');
    api.refusal = ApiError('NOT_FOUND', 404, false, 'no such route');
    expect(
      await skipDay(scope, args: progressArgs, date: '2026-12-13'),
      isFalse,
    );
    expect(skipped(), {'2026-11-22'});
    await scope.pump();
    expect(homeReads, 2);
  });
}
