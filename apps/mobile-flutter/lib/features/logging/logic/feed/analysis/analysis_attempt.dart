import 'package:flutter/foundation.dart';

import '../../../../../models/http/stream_analyze_input.dart';
import '../../../widgets/loaders/loader_registry.dart';
import '../../relog/mentions.dart';

@immutable
class AnalysisAttempt {
  AnalysisAttempt(this.request, this.draft, {this.consentAsked = false});

  final StreamAnalyzeInput request;
  final MentionSnapshot? draft;
  final bool consentAsked;
  final DateTime sentAt = DateTime.now();
  final int loaderIndex = pickLoaderIndex();

  String get shownLabel => request.displayText ?? request.message;

  bool owns(MentionSnapshot current) {
    final sent = draft;
    return sent != null &&
        current.text == sent.text &&
        listEquals(
          [for (final pick in current.mentions) pick.stageId],
          [for (final pick in sent.mentions) pick.stageId],
        );
  }
}
