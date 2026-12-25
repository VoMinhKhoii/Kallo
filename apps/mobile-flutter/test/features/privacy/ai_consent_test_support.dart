import 'package:kallo_mobile/services/http/api_client.dart';

class FakeApiClient extends ApiClient {
  final List<(String, Object?)> puts = [];
  final List<String> gets = [];
  Object? Function(Object? body)? reply;
  Object? Function(String path)? getReply;

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    puts.add((path, body));
    final answer = reply!(body);
    return (answer is Future ? await answer : answer) as T;
  }

  @override
  Future<T> get<T>(String path) async {
    gets.add(path);
    final answer = getReply!(path);
    return (answer is Future ? await answer : answer) as T;
  }
}
