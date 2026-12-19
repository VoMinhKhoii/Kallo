import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/http/api_auth.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const _memberId = 'b1ffcd00-ad1c-4ff9-8c7e-7ccace491b22';

ApiClient _clientAnswering(Map<String, Object?> error) {
  final auth = GoTrueClient(
    url: 'https://auth.example.test',
    autoRefreshToken: false,
  );
  addTearDown(auth.dispose);
  final transport = MockClient(
    (request) async => http.Response(
      jsonEncode({'error': error}),
      409,
      headers: {'content-type': 'application/json; charset=utf-8'},
    ),
  );
  addTearDown(transport.close);
  return ApiClient(httpClient: transport, auth: ApiAuth(client: () => auth));
}

Map<String, Object?> _circleLimit([Map<String, Object?> extra = const {}]) => {
  'code': 'CIRCLE_LIMIT_REACHED',
  'status': 409,
  'retryable': false,
  'message': 'Mai đã đạt giới hạn 2 nhóm của gói miễn phí.',
  ...extra,
};

Matcher _throwsMemberId(String? memberId) => throwsA(
  isA<ApiError>()
      .having((error) => error.code, 'code', 'CIRCLE_LIMIT_REACHED')
      .having((error) => error.status, 'status', 409)
      .having((error) => error.memberId, 'memberId', memberId),
);

void main() {
  test('a circle limit envelope carries the capped member id', () async {
    final api = _clientAnswering(_circleLimit({'memberId': _memberId}));
    await expectLater(
      api.post<dynamic>('/api/v1/chat-groups', {'name': 'Nhóm'}),
      _throwsMemberId(_memberId),
    );
  });

  test('an envelope without a member id leaves it null', () async {
    final api = _clientAnswering(_circleLimit());
    await expectLater(
      api.post<dynamic>('/api/v1/chat-groups', {'name': 'Nhóm'}),
      _throwsMemberId(null),
    );
  });

  test('a member id that is not a string is ignored', () async {
    final api = _clientAnswering(_circleLimit({'memberId': 42}));
    await expectLater(
      api.post<dynamic>('/api/v1/chat-groups', {'name': 'Nhóm'}),
      _throwsMemberId(null),
    );
  });
}
