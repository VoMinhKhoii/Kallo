import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kallo_mobile/services/http/api_auth.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

class _NoSession extends Fake implements ApiAuth {
  @override
  Future<Session?> session({bool refreshAhead = true}) async => null;
}

MealVoiceApi _api(Object Function(http.Request req) respond) {
  final httpClient = MockClient((req) async {
    expect(req.url.path, '/api/v1/logging/voice');
    return http.Response(
      jsonEncode(respond(req)),
      200,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );
  });
  return MealVoiceApi(ApiClient(httpClient: httpClient, auth: _NoSession()));
}

void main() {
  test('posts only PCM, owner, disclosure and the one-clip decision', () async {
    final voice = _api((req) {
      if (req.method == 'GET') {
        return {'canShare': true, 'userId': 'owner', 'reviewEpoch': 'epoch'};
      }
      expect(req.method, 'POST');
      expect(jsonDecode(req.body), {
        'pcm': 'AP8B/g==',
        'userId': 'owner',
        'reviewEpoch': 'epoch',
        'consent': 'vertex-us-v1',
        'shareForReview': false,
      });
      return {'text': 'Bún bò Huế không hành', 'shared': false};
    });
    final access = await voice.access('owner');
    expect(access.canShare, isTrue);
    final result = await voice.transcribe(
      'owner',
      Uint8List.fromList([0, 255, 1, 254]),
      share: false,
      reviewEpoch: access.reviewEpoch,
      abort: Completer<void>().future,
    );
    expect(result, (text: 'Bún bò Huế không hành', shared: false));
  });

  for (final payload in [
    {'userId': 'other', 'reviewEpoch': null, 'canShare': true},
    {'userId': 'owner', 'canShare': true},
    {'userId': 'owner', 'reviewEpoch': null, 'canShare': 'yes'},
  ]) {
    test('refuses mismatched or incomplete access $payload', () async {
      final voice = _api((_) => payload);
      await expectLater(voice.access('owner'), throwsA(VoiceProblem.network));
    });
  }
}
