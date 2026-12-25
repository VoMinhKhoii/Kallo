import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../../models/http/stream_analyze_input.dart';
import '../../../../../models/logging/relog.dart';
import '../../../../../models/logging/streaming.dart';
import '../../../../privacy/logic/ai_consent_gate.dart';
import '../../../../privacy/widgets/ai_consent_dialog.dart';
import '../../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../data/logging_providers.dart';
import '../../../data/logging_ui_state.dart';
import '../../../data/stream_analysis_controller.dart';
import '../../../widgets/relog/mention_text_controller.dart';
import '../../../widgets/sheets/manual/manual_log_sheet.dart';
import '../../../widgets/terminal/failed_attempt_card.dart';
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
  final _failedCards = <String, AnalysisAttempt>{};

  StreamAnalysisState get _stream => ref.read(streamAnalysisProvider);
  bool get _ownsFeed => ref.read(loggingUiOwnerProvider) == day().userId;

  void listen() {
    ref.listen(loggingUiOwnerProvider, (_, _) {
      _consent = AiConsentAsk();
      _deferredDrafts.clear();
      _failedCards.clear();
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
    final card = _failedCards[date];
    if (card != null && _stream.failed != card) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!ref.context.mounted ||
            !_ownsFeed ||
            day().date != date ||
            _failedCards[date] != card ||
            _stream.failed == card) {
          return;
        }
        _failedCards.remove(date);
        final draft = card.draft;
        if (draft != null && composer.text.isEmpty) composer.restore(draft);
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
      (asked) {
        if (!current()) return;
        final attempt = AnalysisAttempt(request, draft, consentAsked: asked);
        _deferredDrafts.remove(request.loggedDate);
        _failedCards.remove(request.loggedDate);
        if (_consentNote?.request.loggedDate == request.loggedDate) {
          _consentNote = null;
        }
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

  AnalysisAttempt? get _consentNote => ref.read(consentKeptNoteProvider);
  set _consentNote(AnalysisAttempt? attempt) =>
      ref.read(consentKeptNoteProvider.notifier).state = attempt;

  Future<void> reviewConsent() async {
    final kept = _consentNote;
    final context = ref.context;
    if (kept == null || !await showAiConsentDialog(context)) return;
    if (context.mounted && _consentNote == kept) _consentNote = null;
  }

  void clear(AnalysisAttempt? attempt) {
    if (attempt != null && _stream.attempt == attempt) {
      final date = attempt.request.loggedDate;
      if (_failedCards[date] == attempt) _failedCards.remove(date);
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
    final refusal = stream.refusal;
    if (stream.retryable &&
        (refusal == null ||
            refusal == PreStreamRefusal.error ||
            refusal == PreStreamRefusal.rateLimited)) {
      _failedCards[attempt.request.loggedDate] = attempt;
    } else {
      _restore(attempt);
    }
    if (stream.refusal == PreStreamRefusal.consentRequired) {
      if (aiConsentRefusalMayAsk(ref, asked: attempt.consentAsked)) {
        _gated(
          attempt.request,
          attempt.draft,
          onDeclined: () => clear(attempt),
        );
      } else {
        clear(attempt);
        if (attempt.draft != null) _consentNote = attempt;
      }
    } else if (stream.refusal == PreStreamRefusal.paymentRequired) {
      ref.context.push('/paywall');
    } else if (stream.refusal == PreStreamRefusal.dailyLimit) {
      _dailyLimit(attempt);
    } else {
      showTopToast(
        ref.context,
        failedAttemptExplanation(
          retryable: stream.retryable,
          rateLimitMessage: stream.rateLimitMessage,
        ),
        variant: TopToastVariant.error,
      );
    }
  }

  bool _keptNote(AnalysisAttempt attempt) {
    final draft = attempt.draft;
    if (draft == null) return false;
    final date = attempt.request.loggedDate;
    if (date != day().date) return _deferredDrafts[date] == draft;
    return attempt.owns(composer.snapshot());
  }

  Future<void> _dailyLimit(AnalysisAttempt attempt) async {
    if (_keptNote(attempt)) clear(attempt);
    final context = ref.context;
    final manual = await showKalloConfirm(
      context,
      title: 'logging.failedAttempt.dailyLimit.title'.tr(),
      description: 'logging.failedAttempt.dailyLimit.body'.tr(),
      confirmLabel: 'logging.failedAttempt.dailyLimit.enterManually'.tr(),
      cancelLabel: 'logging.failedAttempt.dailyLimit.keepNote'.tr(),
    );
    if (!manual || !context.mounted || !_ownsFeed) return;
    await showManualLogSheet(
      context,
      userId: day().userId,
      date: attempt.request.loggedDate,
    );
  }
}
