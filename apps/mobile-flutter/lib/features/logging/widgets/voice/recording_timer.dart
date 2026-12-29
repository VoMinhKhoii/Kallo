import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/voice/voice_recorder.dart';

class RecordingTimer extends StatefulWidget {
  const RecordingTimer({super.key});

  @override
  State<RecordingTimer> createState() => _RecordingTimerState();
}

class _RecordingTimerState extends State<RecordingTimer> {
  int left = VoiceRecorder.seconds;
  late final Timer timer;

  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 1), (t) {
      setState(
        () =>
            left = (VoiceRecorder.seconds - t.tick).clamp(
              0,
              VoiceRecorder.seconds,
            ),
      );
    });
  }

  @override
  void dispose() {
    timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.center,
    crossAxisAlignment: WrapCrossAlignment.center,
    spacing: KalloSpacing.sp2,
    children: [
      Icon(
        LucideIcons.mic300,
        color: KalloColors.danger,
        size: KalloIcons.action,
      ),
      Text(tr('logging.voice.recording'), style: dashBody()),
      Text(
        tr('logging.voice.left', namedArgs: {'seconds': '$left'}),
        style: dashMeta(tabular: true),
      ),
    ],
  );
}
