import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../dashboard/data/dashboard_providers.dart'
    show dashboardBundleProvider;
import '../../../../services/http/api_client.dart';
import '../../../onboarding/providers/onboarding_providers.dart'
    show profileProvider;
import '../logging_keys.dart';
import '../logging_models.dart';

const kHeldDayRecheck = Duration(milliseconds: 600);

LoggingDayData? dayHeldByHome(Ref<Object?> ref, String userId, String date) {
  final home = dashboardBundleProvider((userId: userId, date: date));
  if (!ref.exists(home)) return null;
  final load = ref.read(home);
  final bundle = load.valueOrNull;
  final day = bundle?.dayJson;
  if (bundle == null ||
      day == null ||
      load.isLoading ||
      load.hasError ||
      bundle.saved ||
      bundle.timezoneOffset != timezoneOffsetMinutes()) {
    return null;
  }
  return LoggingDayData.fromJson(day);
}

final loggingProfileProvider =
    FutureProvider.autoDispose<Map<String, dynamic>?>((ref) async {
      final api = ref.watch(apiClientProvider);
      return api.get<Map<String, dynamic>?>('/api/v1/onboarding/profile');
    });

final feedProfileProvider = Provider.autoDispose
    .family<LoggingProfile?, String>((ref, userId) {
      final fresh = ref.watch(loggingProfileProvider);
      final row =
          fresh.hasValue
              ? fresh.value
              : ref.watch(profileProvider).valueOrNull?.raw;
      if (row == null && fresh.isLoading) return null;
      return LoggingProfile.fromProfileRow(userId, row);
    });
