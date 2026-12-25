import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart'
    hide loggingDayProvider;
import 'package:kallo_mobile/shared/logic/display_format.dart';

void main() {
  test('a meal added to a past day refreshes the Home that shows today', () {
    final stale = <ProviderOrFamily>[];
    invalidateMealSurfaces(stale.add, 'u1', '2026-10-20');
    for (final date in ['2026-10-20', todayDateString()]) {
      expect(
        stale,
        contains(dashboardBundleProvider((userId: 'u1', date: date))),
      );
    }
  });
}
