import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/progress_archive_provider.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart'
    hide loggingDayProvider;
import 'package:kallo_mobile/features/logging/logic/timeline_utils.dart'
    show addDays;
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

  test(
    'only a day Home does not load by itself refreshes the older months',
    () {
      bool refreshes(int daysAgo) {
        final stale = <ProviderOrFamily>[];
        final day = addDays(todayDateString(), -daysAgo);
        invalidateMealSurfaces(stale.add, 'u1', day);
        return stale.contains(progressArchiveProvider);
      }

      expect(refreshes(0), isFalse);
      expect(refreshes(89), isFalse);
      expect(refreshes(90), isTrue);
    },
  );
}
