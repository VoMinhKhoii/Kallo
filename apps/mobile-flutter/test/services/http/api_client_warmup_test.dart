import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

void main() {
  test('warmup pings the health route', () async {
    final seen = <http.Request>[];
    final api = ApiClient(
      httpClient: MockClient((request) async {
        seen.add(request);
        return http.Response('{"ok":true}', 200);
      }),
    );

    await api.warmup();

    expect(seen.single.method, 'GET');
    expect(seen.single.url.path, '/api/healthz');
    expect(seen.single.headers.containsKey('authorization'), isFalse);
  });

  test('warmup ignores an unreachable server', () async {
    final api = ApiClient(
      httpClient: MockClient(
        (request) async => throw http.ClientException('offline'),
      ),
    );

    await expectLater(api.warmup(), completes);
  });
}
