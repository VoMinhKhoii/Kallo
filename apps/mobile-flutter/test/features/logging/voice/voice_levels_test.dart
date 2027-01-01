import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/voice/voice_levels.dart';

void main() {
  test(
    'the waveform reads signed little-endian samples across chunk boundaries',
    () {
      final levels = VoiceLevels();
      addTearDown(levels.dispose);
      final frame = ByteData(2080);
      void feed(int amplitude) {
        for (var i = 0; i < frame.lengthInBytes; i += 2) {
          frame.setInt16(i, i % 4 == 0 ? amplitude : -amplitude, Endian.little);
        }
        levels.add(Uint8List.sublistView(frame, 0, 1));
        levels.add(Uint8List.sublistView(frame, 1));
      }

      feed(0);
      feed(10);
      feed(900);
      feed(24000);
      feed(12000);
      expect(levels.bars, hasLength(5));
      expect(levels.bars.take(2), [0, 0]);
      expect(levels.bars[2], inExclusiveRange(0, 1));
      expect(levels.bars[3], 1);
      expect(levels.bars[4], closeTo(0.5, 0.03));
    },
  );
}
