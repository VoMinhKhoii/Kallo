import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';
import 'package:record/record.dart';

class FakeMic extends Fake implements AudioRecorder {
  final audio = StreamController<Uint8List>(onCancel: () async {});
  final states = StreamController<RecordState>(onCancel: () async {});
  bool disposed = false;
  int requests = 0;
  Future<void>? finishStop;
  final permission = Completer<bool>();
  RecordConfig? config;

  @override
  Future<bool> hasPermission({bool request = true}) {
    requests++;
    return permission.future;
  }

  @override
  Future<bool> isEncoderSupported(AudioEncoder encoder) async => true;

  @override
  Future<Stream<Uint8List>> startStream(RecordConfig config) async {
    this.config = config;
    return audio.stream;
  }

  @override
  Stream<RecordState> onStateChanged() => states.stream;

  @override
  Future<String?> stop() async {
    if (finishStop case final pending?) await pending;
    unawaited(audio.close());
    return null;
  }

  @override
  Future<void> dispose() async {
    disposed = true;
    unawaited(audio.close());
    unawaited(states.close());
  }
}

class FakeVoiceApi extends Fake implements MealVoiceApi {
  bool adult = true;
  bool paid = true;
  final calls = <({int length, bool share})>[];
  final response = Completer<VoiceDraft>();

  @override
  Future<VoiceAccess> access(String userId) async {
    if (!paid) throw VoiceProblem.paid;
    return (canShare: adult, reviewEpoch: 'test-epoch');
  }

  @override
  Future<VoiceDraft> transcribe(
    String userId,
    Uint8List pcm, {
    required bool share,
    required String? reviewEpoch,
    required Future<void> abort,
  }) async {
    expect(reviewEpoch, 'test-epoch');
    calls.add((length: pcm.length, share: share));
    return response.future;
  }
}
