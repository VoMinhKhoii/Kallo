import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../models/http/stream_analyze_input.dart';
import '../../../../../models/logging/relog.dart';
import '../../../../../models/logging/streaming.dart';
import '../../../../privacy/data/ai_consent_providers.dart';
import '../../../../privacy/logic/ai_consent_gate.dart';
import '../../../data/logging_providers.dart';
import '../../../data/logging_ui_state.dart';
import '../../../data/stream_analysis_controller.dart';
import '../../../widgets/relog/mention_text_controller.dart';
import '../../relog/mentions.dart';
import 'analysis_actions.dart';
import 'analysis_attempt.dart';

class FeedAnalysisRun {
  FeedAnalysisRun({
    required this.ref,
    required this.day,
    required this.composer,
    required this.onScrollToAnswer,
  });

  final WidgetRef ref;
  final LoggingDayArgs Function() day;
  final MentionTextEditingController composer;
  final VoidCallback onScrollToAnswer;

  AiConsentAsk _consent = AiConsentAsk();
  final _deferredDrafts = <String, MentionSnapshot>{};

  StreamAnalysisState get _stream => ref.read(streamAnalysisProvider);
  bool get _ownsFeed => ref.read(loggingUiOwnerProvider) == day().userId;

  void listen() {
    ref.listen(loggingUiOwnerProvider, (_, _) {
      _consent = AiConsentAsk();
      _deferredDrafts.clear();
    });
    ref.listen(streamAnalysisProvider, (previous, next) {
      final attempt = next.attempt;
      if (attempt == null || previous?.status == next.status || !_ownsFeed) {
        return;
      }
      if (next.status == StreamStatus.done) {
        refreshStagedAnalysisDay(ref, day().userId);
        if (attempt.request.loggedDate == day().date) {
          HapticFeedback.lightImpact();
        }
      } else if (next.status == StreamStatus.error) {
        _fail(next, attempt);
      }
    });
    final date = day().date;
    final pending = _deferredDrafts[date];
    if (pending != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!ref.context.mounted ||
            !_ownsFeed ||
            day().date != date ||
            _deferredDrafts[date] != pending) {
          return;
        }
        _deferredDrafts.remove(date);
        if (composer.text.isEmpty) composer.restore(pending);
      });
    }
  }

  void submit(String message, {List<ComposerPickRef>? refs}) =>
      _submit(message, composer.snapshot(), refs);

  void startParked(String text) =>
      _submit(text, MentionSnapshot(text: text, mentions: const []), null);

  void _submit(
    String message,
    MentionSnapshot draft,
    List<ComposerPickRef>? refs,
  ) {
    final request = mealRequest(
      ref,
      message: message,
      date: day().date,
      draft: draft,
      refs: refs,
    );
    _gated(
      request,
      draft,
      onDeclined: () => _restore(AnalysisAttempt(request, draft)),
    );
  }

  void retry() {
    final attempt = _stream.failed;
    if (attempt == null || !_stream.retryable) return;
    _gated(attempt.request, attempt.draft);
  }

  void restartClarify(String answer) {
    final question = _stream.revealed;
    if (question == null) return;
    final request = question.request;
    _gated(
      StreamAnalyzeInput(
        message: request.message,
        loggedDate: request.loggedDate,
        timezoneOffset: request.timezoneOffset,
        mode: 'cheat',
        cheatIntensity: request.cheatIntensity,
        clarifyAnswer: answer,
        attemptId: request.attemptId,
      ),
      question.draft,
    );
  }

  void _gated(
    StreamAnalyzeInput request,
    MentionSnapshot? draft, {
    VoidCallback? onDeclined,
  }) {
    if (!_ownsFeed) return;
    final consent = _consent;
    final previous = _stream.attempt;
    bool current() =>
        _consent == consent && _ownsFeed && _stream.attempt == previous;
    consent.run(
      ref.context,
      ref,
      () {
        if (!current()) return;
        final attempt = AnalysisAttempt(request, draft);
        _deferredDrafts.remove(request.loggedDate);
        refreshStagedAnalysisDay(ref, day().userId);
        if (request.loggedDate == day().date) {
          if (request.clarifyAnswer == null &&
              attempt.owns(composer.snapshot())) {
            composer.clear();
          }
          onScrollToAnswer();
        }
        ref.read(streamAnalysisProvider.notifier).start(attempt);
      },
      onDeclined: () {
        if (current()) onDeclined?.call();
      },
    );
  }

  void clear(AnalysisAttempt? attempt) {
    if (attempt != null && _stream.attempt == attempt) {
      ref.read(streamAnalysisProvider.notifier).reset();
    }
  }

  void cancel(AnalysisAttempt? attempt) {
    if (attempt == null || _stream.inFlight != attempt) return;
    ref.read(streamAnalysisProvider.notifier).cancel();
    _restore(attempt);
  }

  void _restore(AnalysisAttempt attempt) {
    final draft = attempt.draft;
    if (draft == null || !_ownsFeed) return;
    if (attempt.request.loggedDate != day().date) {
      _deferredDrafts[attempt.request.loggedDate] = draft;
    } else if (composer.text.isEmpty) {
      composer.restore(draft);
    }
  }

  void _fail(StreamAnalysisState stream, AnalysisAttempt attempt) {
    _restore(attempt);
    if (stream.refusal == PreStreamRefusal.consentRequired) {
      ref.read(aiConsentRecordProvider.notifier).markMissing();
      _gated(attempt.request, attempt.draft, onDeclined: () => clear(attempt));
    } else if (stream.refusal == PreStreamRefusal.paymentRequired) {
      ref.context.push('/paywall');
    }
  }
}
