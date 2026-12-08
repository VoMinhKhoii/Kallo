import 'package:kallo_mobile/services/http/api_client.dart';

class FakeApiClient extends ApiClient {
  final List<(String, Object?)> puts = [];
  Object? Function(Object? body)? reply;

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    puts.add((path, body));
    return reply!(body) as T;
  }
}
