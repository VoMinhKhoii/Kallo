import 'dart:async';
import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/voice/voice_levels.dart';
import '../../logic/voice/voice_recorder.dart';

class RecordingTimer extends StatefulWidget {
  const RecordingTimer({super.key, required this.levels});

  final VoiceLevels levels;

  @override
  State<RecordingTimer> createState() => _RecordingTimerState();
}

class _RecordingTimerState extends State<RecordingTimer> {
  int elapsed = 0;
  late final Timer timer;

  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 1), (t) {
      setState(() => elapsed = t.tick.clamp(0, VoiceRecorder.seconds));
    });
  }

  @override
  void dispose() {
    timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: RepaintBoundary(
          child: CustomPaint(
            size: const Size.fromHeight(KalloSpacing.sp3_5 * 2),
            painter: _Waveform(
              widget.levels,
              KalloColors.text,
              MediaQuery.disableAnimationsOf(context) ? elapsed : null,
            ),
          ),
        ),
      ),
      const SizedBox(width: KalloSpacing.sp2),
      SizedBox.square(
        dimension: KalloSpacing.sp2,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: KalloColors.danger,
            shape: BoxShape.circle,
          ),
        ),
      ),
      const SizedBox(width: KalloSpacing.sp1_5),
      Semantics(
        label: tr('logging.voice.recording'),
        value: tr(
          'logging.voice.left',
          namedArgs: {'seconds': '${VoiceRecorder.seconds - elapsed}'},
        ),
        excludeSemantics: true,
        child: Text(
          '0:${elapsed.toString().padLeft(2, '0')}',
          style: dashMeta(color: KalloColors.text, tabular: true),
        ),
      ),
      const SizedBox(width: KalloSpacing.sp1),
    ],
  );
}

class _Waveform extends CustomPainter {
  _Waveform(this.levels, this.color, this.tick)
    : super(repaint: tick == null ? levels : null);

  final VoiceLevels levels;
  final Color color;
  final int? tick;

  @override
  void paint(Canvas canvas, Size size) {
    final paint =
        Paint()
          ..strokeWidth = 2.5
          ..strokeCap = StrokeCap.round;
    final center = size.height / 2;
    var index = levels.bars.length - 1;
    for (var x = size.width - 2; x > 0; x -= 5) {
      final bar = index < 0 ? 0.0 : levels.bars[index] * (size.height - 3) / 2;
      paint.color = color.withValues(
        alpha: index < 0 ? 0.18 : math.min(1.0, 0.3 + x / 42),
      );
      canvas.drawLine(
        Offset(x, center - bar),
        Offset(x, center + bar + 0.01),
        paint,
      );
      index--;
    }
  }

  @override
  bool shouldRepaint(_Waveform oldDelegate) =>
      oldDelegate.levels != levels ||
      oldDelegate.color != color ||
      oldDelegate.tick != tick;
}
