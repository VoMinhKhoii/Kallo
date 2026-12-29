import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../../services/voice/meal_voice_api.dart';
import 'voice_recorder.dart';

enum VoiceStep {
  checking,
  intro,
  asking,
  waiting,
  recording,
  preparing,
  ready,
  sending,
  review,
  failed,
}

typedef VoiceTrack = void Function(Map<String, Object> properties);

class VoiceSession extends ChangeNotifier {
  VoiceSession({
    required this.userId,
    required this.api,
    required this.createRecorder,
    required this.track,
    required this.isCurrent,
  });

  final String userId;
  final MealVoiceApi api;
  final VoiceRecorder Function() createRecorder;
  final VoiceTrack track;
  final bool Function() isCurrent;
  VoiceStep step = VoiceStep.checking;
  VoiceProblem? problem;
  VoiceAccess? _access;
  bool get canShare => _access?.canShare ?? false;
  bool share = false;
  VoiceDraft? draft;
  VoiceRecorder? _recorder;
  Uint8List? _audio;
  Completer<void>? _upload;
  bool _closed = false;

  bool checkCurrent() {
    if (_closed) return false;
    if (isCurrent()) return true;
    _fail(VoiceProblem.changed);
    return false;
  }

  void _set(VoiceStep next) {
    if (_closed) return;
    step = next;
    notifyListeners();
  }

  void _fail(VoiceProblem reason) {
    if (_closed) return;
    _release();
    problem = reason;
    track({'stage': 'failed', 'reason': reason.name});
    _set(VoiceStep.failed);
  }

  Future<void> open() async {
    track({'stage': 'opened'});
    try {
      final eligible = await api.access(userId);
      if (!checkCurrent()) return;
      _access = eligible;
      _set(VoiceStep.intro);
    } catch (error) {
      _fail(VoiceProblem.from(error));
    }
  }

  Future<void> start(Future<bool> Function() consent) async {
    if (!checkCurrent() ||
        !{VoiceStep.intro, VoiceStep.ready, VoiceStep.review}.contains(step)) {
      return;
    }
    _audio = null;
    share = false;
    draft = null;
    _set(VoiceStep.asking);
    try {
      final allowed = await consent();
      if (!checkCurrent()) return;
      if (!allowed) {
        _set(VoiceStep.intro);
        return;
      }
      _set(VoiceStep.waiting);
      final recorder = _recorder = createRecorder();
      await recorder.start(
        isCurrent: checkCurrent,
        onLimit: stop,
        onFailure: () => _fail(VoiceProblem.recording),
      );
      if (_recorder != recorder || !checkCurrent()) return;
      track({'stage': 'recording'});
      _set(VoiceStep.recording);
    } catch (error) {
      _fail(error is VoiceProblem ? error : VoiceProblem.recording);
    }
  }

  Future<void> stop() async {
    final recorder = _recorder;
    if (step != VoiceStep.recording || recorder == null || _closed) return;
    _set(VoiceStep.preparing);
    try {
      final bytes = await recorder.stop();
      if (_recorder != recorder || !checkCurrent()) return;
      _recorder = null;
      _audio = bytes;
      track({'stage': 'captured'});
      _set(VoiceStep.ready);
    } catch (error) {
      _fail(error is VoiceProblem ? error : VoiceProblem.recording);
    }
  }

  void chooseShare(bool value) {
    if (!canShare || step != VoiceStep.ready || _closed) return;
    share = value;
    notifyListeners();
  }

  Future<void> transcribe() async {
    final audio = _audio;
    if (step != VoiceStep.ready || audio == null || !checkCurrent()) return;
    _audio = null;
    final upload = _upload = Completer<void>();
    _set(VoiceStep.sending);
    track({'stage': 'submitted'});
    final timer = Stopwatch()..start();
    try {
      final result = await api.transcribe(
        userId,
        audio,
        share: share && canShare,
        reviewEpoch: _access?.reviewEpoch,
        abort: upload.future,
      );
      _upload = null;
      if (!checkCurrent()) return;
      draft = result;
      track({'stage': 'received', 'elapsed_ms': timer.elapsedMilliseconds});
      _set(VoiceStep.review);
    } catch (error) {
      _fail(VoiceProblem.from(error));
    }
  }

  void _release() {
    _upload?.complete();
    _upload = null;
    final recorder = _recorder;
    _recorder = null;
    _audio = null;
    draft = null;
    if (recorder != null) {
      unawaited(recorder.dispose().catchError((Object _) {}));
    }
  }

  void close({String? accepted}) {
    if (_closed) return;
    _closed = true;
    if (accepted != null && step == VoiceStep.review) {
      track({'stage': 'used', 'edited': accepted != draft?.text});
    } else if (step != VoiceStep.failed) {
      track({'stage': 'cancelled'});
    }
    _release();
  }

  @override
  void dispose() {
    close();
    super.dispose();
  }
}

String? withVoiceText(String previous, String addition) {
  final words = addition.trim();
  final before = previous.trimRight();
  final result = before.isEmpty ? words : '$before $words';
  return words.isEmpty || result.trim().length > 500 ? null : result;
}
