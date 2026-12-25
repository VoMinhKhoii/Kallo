import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kallo_mobile/services/http/api_auth.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

class _SignedOut extends Fake implements ApiAuth {
  @override
  Future<Session?> session({bool refreshAhead = true}) async => null;

  @override
  Future<bool> recover(Session? sent) async => false;
}

typedef Answer = Future<http.Response> Function();

http.Response reply(int status, Object body) => http.Response(
  jsonEncode(body),
  status,
  headers: {'content-type': 'application/json'},
);

Answer refuses(int status, String code) =>
    () async => reply(status, {
      'error': {
        'code': code,
        'status': status,
        'retryable': false,
        'message': 'server words',
      },
    });

Future<http.Response> drops() async =>
    throw http.ClientException('connection interrupted');

class FeedbackServer {
  final uploads = <Answer>[];
  final reports = <Answer>[];
  final sent = <Map<String, dynamic>>[];
  int uploaded = 0;

  late final api = ApiClient(
    auth: _SignedOut(),
    httpClient: MockClient((request) async {
      if (request.url.path == '/api/v1/feedback/screenshot') {
        uploaded++;
        if (uploads.isNotEmpty) return uploads.removeAt(0)();
        return reply(200, {'path': 'me/$uploaded.png'});
      }
      expect(request.url.path, '/api/v1/feedback');
      sent.add(jsonDecode(request.body) as Map<String, dynamic>);
      if (reports.isNotEmpty) return reports.removeAt(0)();
      return reply(200, {'id': 'stored'});
    }),
  );
}
