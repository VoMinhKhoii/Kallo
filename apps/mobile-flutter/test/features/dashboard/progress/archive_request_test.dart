import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/progress_archive_provider.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../dashboard_load_test_support.dart' show ownerId, sessionFor;
import 'progress_fixtures.dart';

const _args = (userId: ownerId, date: progressToday);

class _Api extends ApiClient {
  _Api({this.refusesWeights = false});

  final bool refusesWeights;
  final List<String> paths = [];

  @override
  Future<T> get<T>(String path) async {
    paths.add(path.replaceFirst(RegExp(r'&tz=.*'), ''));
    if (!path.startsWith('/api/v1/weight')) {
      return {'cells': <dynamic>[], 'monthHeaders': <dynamic>[]} as T;
    }
    if (refusesWeights) {
      throw ApiError('VALIDATION_FAILED', 400, false, 'range');
    }
    return weightsOf([(date: '2026-02-02', kg: 80)], recent: false).toJson()
        as T;
  }
}

void main() {
  ProviderContainer open(_Api api) {
    final container = ProviderContainer(
      overrides: [
        currentSessionProvider.overrideWithValue(sessionFor(ownerId)),
        apiClientProvider.overrideWithValue(api),
      ],
    );
    addTearDown(container.dispose);
    return container;
  }

  test('asks both routes for the same 371 days', () async {
    final api = _Api();
    final archive = await open(api).read(progressArchiveProvider(_args).future);
    expect(api.paths, [
      '/api/v1/dashboard/heatmap?range=371d',
      '/api/v1/weight/summary?range=371d',
    ]);
    expect(archive.weights.weights, [80]);
  });

  test('a server that still stops at 90 days fails it once', () async {
    final api = _Api(refusesWeights: true);
    await expectLater(
      open(api).read(progressArchiveProvider(_args).future),
      throwsA(isA<ApiError>()),
    );
    expect(api.paths, hasLength(2));
  });

  test(
    'a new calorie goal or a shared meal reads the older days again',
    () async {
      final api = _Api();
      final container = open(api);
      container.listen(progressArchiveProvider(_args), (_, __) {});
      await container.read(progressArchiveProvider(_args).future);
      container.invalidate(olderDaysProvider);
      await container.read(progressArchiveProvider(_args).future);
      expect(api.paths, hasLength(4));
    },
  );
}
