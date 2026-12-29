import 'dart:math' as math;

import 'package:flutter/foundation.dart';

class VoiceLevels extends ChangeNotifier {
  static const _samples = 1040;
  final bars = <double>[];
  double _energy = 0;
  double _peak = 0.12;
  int _count = 0;
  int? _low;

  void add(Uint8List pcm) {
    var changed = false;
    for (final byte in pcm) {
      if (_low == null) {
        _low = byte;
        continue;
      }
      final sample = (_low! | byte << 8).toSigned(16) / 32768;
      _low = null;
      _energy += sample * sample;
      if (++_count < _samples) continue;
      final rms = math.max(0.0, math.sqrt(_energy / _count) - 0.002);
      _peak = math.max(0.055, math.max(_peak * 0.98, rms));
      bars.add(rms / _peak);
      if (bars.length > 320) bars.removeAt(0);
      _energy = 0;
      _count = 0;
      changed = true;
    }
    if (changed) notifyListeners();
  }
}
