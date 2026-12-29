import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:record/record.dart';

import '../../../../services/voice/meal_voice_api.dart';

class VoiceRecorder {
  VoiceRecorder(this._recorder);

  static const seconds = 20;
  static const _rate = 16000;
  static const _limit = seconds * _rate * 2;
  static const _config = RecordConfig(
    encoder: AudioEncoder.pcm16bits,
    sampleRate: _rate,
    numChannels: 1,
    echoCancel: true,
    iosConfig: IosRecordConfig(
      categoryOptions: [
        IosAudioCategoryOption.defaultToSpeaker,
        IosAudioCategoryOption.allowBluetooth,
        IosAudioCategoryOption.allowBluetoothA2DP,
        IosAudioCategoryOption.mixWithOthers,
      ],
    ),
  );

  final AudioRecorder _recorder;
  final _done = Completer<void>();
  final _pcm = BytesBuilder();
  StreamSubscription<Uint8List>? _subscription;
  StreamSubscription<RecordState>? _stateChanges;
  Timer? _timer;
  bool _closed = false;
  bool _stopping = false;
  bool _failed = false;

  Future<void> start({
    required bool Function() isCurrent,
    required VoidCallback onLimit,
    required VoidCallback onFailure,
    required ValueChanged<Uint8List> onAudio,
  }) async {
    if (!await _recorder.hasPermission()) throw VoiceProblem.permission;
    if (_closed || !isCurrent()) return;
    if (!await _recorder.isEncoderSupported(AudioEncoder.pcm16bits)) {
      throw VoiceProblem.unsupported;
    }
    if (_closed || !isCurrent()) return;
    final stream = await _recorder.startStream(_config);
    if (_closed || !isCurrent()) return;
    void interrupted() {
      _failed = true;
      if (!_closed && !_stopping) onFailure();
    }

    _timer = Timer(const Duration(seconds: seconds), onLimit);
    _stateChanges = _recorder.onStateChanged().listen((state) {
      if (state == RecordState.pause) interrupted();
    }, onError: (Object _) => interrupted());
    _subscription = stream.listen(
      (data) {
        if (_closed) return;
        final remaining = _limit - _pcm.length;
        if (remaining > 0) {
          final chunk =
              data.length > remaining
                  ? Uint8List.sublistView(data, 0, remaining)
                  : data;
          _pcm.add(chunk);
          onAudio(chunk);
        }
        if (_pcm.length >= _limit && !_stopping) onLimit();
      },
      onDone: () {
        if (!_done.isCompleted) _done.complete();
        if (!_stopping && !_closed) interrupted();
      },
      onError: (Object _) => interrupted(),
    );
  }

  Future<Uint8List> stop() async {
    if (_closed || _stopping) throw VoiceProblem.recording;
    _stopping = true;
    _timer?.cancel();
    try {
      await _recorder.stop().timeout(const Duration(seconds: 3));
      await _done.future.timeout(const Duration(seconds: 2));
      if (_closed || _failed || _pcm.length.isOdd) throw VoiceProblem.recording;
      if (_pcm.length < _rate) throw VoiceProblem.noSpeech;
      return _pcm.takeBytes();
    } finally {
      await dispose();
    }
  }

  Future<void> dispose() async {
    if (_closed) return;
    _closed = true;
    _timer?.cancel();
    _pcm.clear();
    if (!_done.isCompleted) _done.complete();
    try {
      if (_stateChanges case final changes?) await changes.cancel();
      if (_subscription case final audio?) await audio.cancel();
    } finally {
      await _recorder.dispose();
    }
  }
}

final voiceRecorderFactoryProvider = Provider<VoiceRecorder Function()>(
  (ref) => () => VoiceRecorder(AudioRecorder()),
);
