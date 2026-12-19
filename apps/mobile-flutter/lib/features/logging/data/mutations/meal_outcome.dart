import '../../../../models/http/api_error.dart';
import '../../../../services/http/api_client.dart';
import '../logging_keys.dart';
import '../logging_models.dart';

bool mealOutcomeUnknown(Object error) =>
    error is! ApiError ||
    error.status == 408 ||
    error.status == 409 ||
    error.status >= 500;

Future<bool> dayHoldsMeal(
  ApiClient api, {
  required String date,
  required String id,
  bool pending = false,
}) async {
  final tz = timezoneOffsetMinutes();
  final json = await api.get<Map<String, dynamic>>(
    '/api/v1/logging/day?date=${Uri.encodeComponent(date)}&tz=$tz',
  );
  final day = LoggingDayData.fromJson(json);
  return pending
      ? day.pendingConfirmations.any((p) => p.id == id)
      : day.persistedMeals.any((m) => m.id == id);
}
