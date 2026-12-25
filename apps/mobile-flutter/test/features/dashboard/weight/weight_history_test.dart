import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/data/weight_history_provider.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/profile/weight.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../dashboard_load_test_support.dart' show ownerId, sessionFor;
import '../progress/progress_fixtures.dart';

const _args = (userId: ownerId, date: progressToday);

class _Api extends ApiClient {
  _Api(this.kg);

  final double kg;
  final List<String> paths = [];
  ApiError? error;

  @override
  Future<T> get<T>(String path) async {
    paths.add(path);
    if (error case final error?) throw error;
    return weightsOf([(date: '2026-10-02', kg: kg)], recent: false).toJson()
        as T;
  }
}

void main() {
  late Directory directory;

  setUp(() {
    DashboardCache.resetSession();
    directory = Directory.systemTemp.createTempSync('weight-history');
  });
  tearDown(() => directory.deleteSync(recursive: true));

  ProviderContainer launch(_Api api) {
    DashboardCache.resetSession();
    final container = ProviderContainer(
      overrides: [
        currentSessionProvider.overrideWithValue(sessionFor(ownerId)),
        apiClientProvider.overrideWithValue(api),
        dashboardCacheProvider.overrideWithValue(
          DashboardCache(directory: () async => directory),
        ),
      ],
    );
    addTearDown(container.dispose);
    container.listen(weightHistoryProvider(_args), (_, __) {});
    return container;
  }

  Future<void> until(bool Function() ready) async {
    for (var i = 0; i < 200 && !ready(); i++) {
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
    expect(ready(), isTrue);
  }

  AsyncValue<WeightSummaryData> read(ProviderContainer container) =>
      container.read(weightHistoryProvider(_args));

  File saved() =>
      File('${directory.path}/dashboard-cache/$ownerId.weight-history.json');

  test('asks for 90 days, and an offline launch still shows them', () async {
    final online = _Api(72);
    final first = launch(online);
    await until(() => read(first).hasValue && saved().existsSync());
    expect(
      online.paths.single,
      startsWith('/api/v1/weight/summary?range=90d&tz='),
    );

    final offline = _Api(0)..error = ApiError('OFFLINE', 503, false, 'offline');
    final second = launch(offline);
    await until(() => read(second).hasError);
    expect(read(second).valueOrNull!.weights, [72]);
  });

  test('losing access deletes the saved weights', () async {
    final first = launch(_Api(72));
    await until(() => read(first).hasValue && saved().existsSync());
    final refused = _Api(0)
      ..error = ApiError('NOT_AUTHENTICATED', 401, false, 'out');
    final second = launch(refused);
    await until(() => read(second).hasError && !saved().existsSync());
  });

  test('signing out deletes the saved weights with the saved day', () async {
    final container = launch(_Api(72));
    await until(() => read(container).hasValue && saved().existsSync());
    await container.read(dashboardCacheProvider).clear(ownerId);
    expect(saved().existsSync(), isFalse);
  });
}
