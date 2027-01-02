import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/health/health_api.dart';
import 'package:kallo_mobile/services/health/health_models.dart';
import 'package:kallo_mobile/services/health/health_providers.dart';
import 'package:kallo_mobile/services/health/health_settings_store.dart';
import 'package:kallo_mobile/services/health/health_writes.dart';
import 'package:kallo_mobile/shell/health_sync_listener.dart';

import '../services/health/health_test_support.dart';

const _user = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

void main() {
  late FakePhone phone;
  late FakeServer server;

  setUp(() {
    phone = FakePhone()..plugIn();
    server = FakeServer();
  });

  Future<ProviderContainer> mount(WidgetTester tester) async {
    final container = ProviderContainer(
      overrides: [
        signedInUserIdProvider.overrideWithValue(_user),
        healthApiProvider.overrideWithValue(server),
        healthSettingsStoreProvider.overrideWithValue(
          MemoryHealthStore()
            ..settings = const HealthSettings(on: {HealthKind.meals}),
        ),
      ],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const HealthSyncListener(child: SizedBox()),
      ),
    );
    await tester.pumpAndSettle();
    return container;
  }

  testWidgets('syncs on start, then the day of each meal saved', (
    tester,
  ) async {
    await mount(tester);
    expect(server.windows, hasLength(1));

    HealthWrites.meal('2026-11-30');
    await tester.pumpAndSettle();
    expect(server.windows.last, (DateTime(2026, 11, 30), DateTime(2026, 12)));
  });

  testWidgets('a shared meal lands on its own local day', (tester) async {
    await mount(tester);
    HealthWrites.mealAt(DateTime(2026, 11, 30, 23).toUtc().toIso8601String());
    await tester.pumpAndSettle();
    expect(server.windows.last.$1, DateTime(2026, 11, 30));
  });

  testWidgets('coming back to the app reads access again', (tester) async {
    final container = await mount(tester);
    container.listen(healthStatusProvider, (_, _) {});
    container.listen(healthAvailabilityProvider, (_, _) {});
    await tester.pumpAndSettle();
    phone.calls.clear();

    for (final state in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pumpAndSettle();
    expect(phone.methods, containsAll(['getAvailability', 'getAccess']));
  });
}
