import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:kallo_mobile/features/logging/logic/voice/voice_recorder.dart';
import 'package:kallo_mobile/features/logging/logic/voice/voice_session.dart';
import 'package:kallo_mobile/services/http/api_auth.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import 'voice_fakes.dart';

class _NoSession extends Fake implements ApiAuth {
  @override
  Future<Session?> session({bool refreshAhead = true}) async => null;
}

class _PausedClient extends http.BaseClient {
  final pending = Completer<void>();
  final resume = Completer<void>();
  bool cancelled = false;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    http.StreamedResponse respond(Map<String, Object?> body) =>
        http.StreamedResponse(
          Stream.value(utf8.encode(jsonEncode(body))),
          200,
          headers: {'content-type': 'application/json'},
        );
    if (request.method == 'GET') {
      return respond({'userId': 'test', 'canShare': true, 'reviewEpoch': null});
    }
    expect(request.method, 'POST');
    if (request is http.AbortableRequest) {
      unawaited(
        request.abortTrigger?.then((_) {
          cancelled = true;
        }),
      );
    }
    pending.complete();
    await resume.future;
    return respond({'text': 'synthetic', 'shared': true});
  }
}

void main() {
  test(
    'cancelling an opted-in capture signals the actual HTTP request',
    () async {
      final client = _PausedClient();
      final api = MealVoiceApi(
        ApiClient(httpClient: client, auth: _NoSession()),
      );
      final mic = FakeMic()..permission.complete(true);
      final voice = VoiceSession(
        userId: 'test',
        api: api,
        createRecorder: () => VoiceRecorder(mic),
        track: (_) {},
        isCurrent: () => true,
      );
      addTearDown(voice.dispose);
      await voice.open();
      await voice.start(() async => true);
      mic.audio.add(Uint8List(24000));
      await voice.stop();
      voice.chooseShare(true);
      final response = voice.transcribe();
      await client.pending.future.timeout(const Duration(seconds: 3));
      voice.close();
      await Future<void>.delayed(Duration.zero);
      final interrupted = client.cancelled;
      client.resume.complete();
      await response;
      expect(voice.draft, isNull);
      expect(interrupted, isTrue);
    },
  );
}
