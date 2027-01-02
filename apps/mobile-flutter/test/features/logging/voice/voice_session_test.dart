import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/voice/voice_recorder.dart';
import 'package:kallo_mobile/features/logging/logic/voice/voice_session.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';
import 'package:record/record.dart';

import 'voice_fakes.dart';

void main() {
  late FakeVoiceApi api;
  late FakeMic mic;
  late VoiceSession session;
  late List<Map<String, Object>> events;
  var current = true;
  Future<bool> allow() async => true;
  Future<void> record() async {
    mic.permission.complete(true);
    await session.start(allow);
  }

  setUp(() {
    current = true;
    api = FakeVoiceApi();
    mic = FakeMic();
    events = [];
    session = VoiceSession(
      userId: 'test',
      api: api,
      createRecorder: () => VoiceRecorder(mic),
      track: events.add,
      isCurrent: () => current,
    );
  });
  tearDown(() => session.dispose());

  test('paid access and AI permission precede microphone access', () async {
    api.paid = false;
    await session.start(allow);
    expect(session.problem, VoiceProblem.paid);
    expect(mic.requests, 0);
  });

  test('a refusal after the day or draft changed stays a change', () async {
    api.paid = false;
    final waiting = session.start(allow);
    current = false;
    await waiting;
    expect(session.problem, VoiceProblem.changed);
    expect(session.refused, isFalse);
  });

  test('declining consent never activates a microphone', () async {
    await session.start(() async => false);
    expect(session.step, VoiceStep.declined);
    expect(mic.requests, 0);
  });

  test('closing while permission is pending never starts a recorder', () async {
    final waiting = session.start(allow);
    await Future<void>.delayed(Duration.zero);
    expect(mic.requests, 1);
    session.close();
    mic.permission.complete(true);
    await waiting;
    expect(mic.disposed, isTrue);
    expect(mic.config, isNull);
    expect(api.calls, isEmpty);
  });

  test(
    'a day or draft change while permission is pending releases the mic',
    () async {
      final waiting = session.start(allow);
      await Future<void>.delayed(Duration.zero);
      expect(mic.requests, 1);
      current = false;
      mic.permission.complete(true);
      await waiting;
      await Future<void>.delayed(Duration.zero);
      expect(mic.config, isNull);
      expect(mic.disposed, isTrue);
      expect(session.step, VoiceStep.failed);
      expect(api.calls, isEmpty);
    },
  );

  test(
    'a late capture cannot leave an inactive composer stuck preparing',
    () async {
      await record();
      mic.audio.add(Uint8List(32000));
      current = false;
      await session.stop();
      expect(mic.disposed, isTrue);
      expect(session.step, VoiceStep.failed);
      expect(api.calls, isEmpty);
    },
  );

  test(
    'stopping buffers PCM and waits for a separate transcribe action',
    () async {
      await record();
      expect(mic.config?.sampleRate, 16000);
      expect(mic.config?.numChannels, 1);
      expect(mic.config?.encoder, AudioEncoder.pcm16bits);
      expect(
        mic.config?.iosConfig.categoryOptions,
        contains(IosAudioCategoryOption.mixWithOthers),
      );
      mic.audio.add(Uint8List(24000));
      await session.stop();
      expect(session.step, VoiceStep.ready);
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
      final submit = session.transcribe();
      await session.transcribe();
      expect(api.calls, [(length: 24000, share: false)]);
      api.response.complete((text: 'bún bò không hành', shared: false));
      await submit;
      expect(session.step, VoiceStep.review);
      session.close(accepted: 'bún bò ít hành');
      expect(events[events.length - 2], {'stage': 'used'});
      expect(events.last, {'stage': 'edited'});
      expect(events.toString(), isNot(contains('bún')));
    },
  );

  test(
    'a buffer larger than 20s stops once and only sends bounded audio',
    () async {
      await record();
      mic.audio.add(Uint8List(650000));
      await Future<void>.delayed(Duration.zero);
      expect(session.step, VoiceStep.ready);
      expect(api.calls, isEmpty);
      session.chooseShare(true);
      api.response.complete((text: 'coffee', shared: true));
      await session.transcribe();
      expect(api.calls, [(length: 640000, share: true)]);
    },
  );

  test(
    'an underage profile cannot opt in and a late response is discarded',
    () async {
      api.adult = false;
      await record();
      mic.audio.add(Uint8List(24000));
      await session.stop();
      session.chooseShare(true);
      final result = session.transcribe();
      session.close();
      api.response.complete((text: 'sensitive meal', shared: false));
      await result;
      expect(api.calls.single.share, isFalse);
      expect(session.draft, isNull);
      expect(events.last['stage'], 'cancelled');
    },
  );

  test('a changed account, day or draft prevents upload', () async {
    await record();
    mic.audio.add(Uint8List(32000));
    await session.stop();
    current = false;
    await session.transcribe();
    expect(session.problem, VoiceProblem.changed);
    expect(api.calls, isEmpty);
  });

  test(
    'an interruption releases the microphone and drops captured speech',
    () async {
      await record();
      mic.audio.add(Uint8List(32000));
      mic.states.add(RecordState.pause);
      await Future<void>.delayed(Duration.zero);
      expect(session.problem, VoiceProblem.recording);
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
    },
  );

  test('draft insertion preserves the sentence and never clips quantities', () {
    expect(withVoiceText('rice  ', ' 2 eggs '), 'rice 2 eggs');
    expect(withVoiceText('x' * 498, 'a'), hasLength(500));
    expect(withVoiceText('x' * 498, '12 g'), isNull);
    expect(withVoiceText('rice', ' '), isNull);
  });
}
