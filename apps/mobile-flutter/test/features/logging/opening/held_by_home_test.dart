import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart'
    show dashboardBundleProvider;
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';

import '../../../shell/poses/harness/fixtures.dart';
import '../../../shell/poses/harness/pose_overrides.dart';
import 'log_opening_recorder.dart';

void main() {
  const user = 'pose-viewer';

  Future<ProviderContainer> homeLoaded() async {
    DashboardCache.resetSession();
    final container = ProviderContainer(
      overrides: poseOverrides(
        fixtures: PoseFixtures(),
        api: slowApi(wait: const Duration(milliseconds: 5)),
        signedIn: true,
      ),
    );
    addTearDown(container.dispose);
    await container.read(sessionProvider.future);
    await container.read(_home.future);
    return container;
  }

  test('a settled Home hands Log today without a request', () async {
    final container = await homeLoaded();
    final day = container.read(
      loggingDayProvider(LoggingDayArgs(user, fixtureDay(0))),
    );
    expect(day.isLoading, isFalse);
    expect(day.requireValue.persistedMeals, isNotEmpty);
  });

  test('a Home that is reloading after a save hands over nothing', () async {
    final container = await homeLoaded();
    container.invalidate(_home);
    expect(container.read(_home).isLoading, isTrue);

    final day = container.read(
      loggingDayProvider(LoggingDayArgs(user, fixtureDay(0))),
    );
    expect(day.isLoading, isTrue);
    expect(day.hasValue, isFalse);
  });

  test('a day Home does not hold is fetched', () async {
    final container = await homeLoaded();
    final day = container.read(
      loggingDayProvider(LoggingDayArgs(user, fixtureDay(2))),
    );
    expect(day.isLoading, isTrue);
  });
}

final _home = dashboardBundleProvider((
  userId: 'pose-viewer',
  date: fixtureDay(0),
));
