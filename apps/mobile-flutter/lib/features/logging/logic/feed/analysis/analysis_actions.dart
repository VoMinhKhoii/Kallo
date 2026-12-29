import 'dart:async' show unawaited;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../../models/http/stream_analyze_input.dart';
import '../../../../../models/logging/relog.dart';
import '../../../../../models/logging/streaming.dart';
import '../../../data/logging_keys.dart';
import '../../../data/logging_providers.dart';
import '../../../data/stream_analysis_controller.dart';
import '../../meal_log_mode.dart';
import '../../relog/mentions.dart';
import '../../relog/relog_label.dart';
import 'analysis_attempt.dart';

StreamAnalyzeInput mealRequest(
  WidgetRef ref, {
  required String message,
  required String date,
  required MentionSnapshot draft,
  List<ComposerPickRef>? refs,
}) {
  final cheat = ref.read(mealLogModeProvider) == MealLogMode.cheat;
  final picks = cheat || refs == null || refs.isEmpty ? null : refs;
  return StreamAnalyzeInput(
    message: message.trim(),
    loggedDate: date,
    timezoneOffset: timezoneOffsetMinutes(),
    mode: cheat ? 'cheat' : null,
    cheatIntensity: cheat ? ref.read(cheatIntensityProvider).name : null,
    attemptId: const Uuid().v4(),
    refs: picks,
    displayText:
        picks == null
            ? null
            : capDisplayText(unmarkPicks(draft.text, draft.mentions)),
  );
}

extension AnalysisTurn on StreamAnalysisState {
  AnalysisAttempt? get inFlight => isAnalyzing ? attempt : null;

  AnalysisAttempt? get revealed => status == StreamStatus.done ? attempt : null;

  AnalysisAttempt? get failed =>
      status == StreamStatus.error &&
              refusal != PreStreamRefusal.consentRequired
          ? attempt
          : null;

  String? failedTextOn(String date) =>
      loggedDate == date ? failed?.shownLabel : null;
}

void refreshStagedAnalysisDay(WidgetRef ref, String userId) {
  final stream = ref.read(streamAnalysisProvider);
  final date = stream.loggedDate;
  if (stream.status != StreamStatus.done ||
      stream.analysisId == null ||
      date == null) {
    return;
  }
  unawaited(
    ref
        .read(loggingDayProvider(LoggingDayArgs(userId, date)).notifier)
        .refresh(),
  );
}
