import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/analytics/analytics.dart';
import '../../../../services/analytics/analytics_events.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../services/voice/meal_voice_api.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../privacy/logic/ai_consent_gate.dart';
import '../../logic/voice/voice_recorder.dart';
import '../../logic/voice/voice_session.dart';
import 'voice_steps.dart';

class VoiceRequest {
  const VoiceRequest({
    required this.userId,
    required this.previous,
    required this.isCurrent,
  });

  final String userId;
  final String previous;
  final bool Function() isCurrent;
}

class VoiceBar extends ConsumerStatefulWidget {
  const VoiceBar({super.key, required this.request, required this.onFinish});

  final VoiceRequest request;
  final void Function(String? text, VoidCallback? markEdit) onFinish;

  @override
  ConsumerState<VoiceBar> createState() => _VoiceBarState();
}

class _VoiceBarState extends ConsumerState<VoiceBar>
    with WidgetsBindingObserver {
  late final VoiceSession session;
  final editor = TextEditingController();
  bool closed = false;
  bool details = false;

  bool _current() =>
      mounted &&
      !closed &&
      ref.read(signedInUserIdProvider) == widget.request.userId &&
      widget.request.isCurrent();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final analytics = ref.read(analyticsProvider);
    session = VoiceSession(
      userId: widget.request.userId,
      isCurrent: _current,
      api: ref.read(mealVoiceApiProvider),
      createRecorder: ref.read(voiceRecorderFactoryProvider),
      track:
          (properties) => analytics.capture(
            AnalyticsEvents.voiceMeal,
            properties: properties,
          ),
    )..addListener(_update);
    unawaited(session.start(_consent));
  }

  Future<bool> _consent() async {
    final allowed = await ensureAiConsent(context, ref);
    if (!mounted) return false;
    return allowed &&
        _current() &&
        WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed &&
        (ModalRoute.of(context)?.isCurrent ?? true) &&
        TickerMode.valuesOf(context).enabled;
  }

  void _update() {
    if (!mounted || closed) return;
    if (session.step == VoiceStep.declined) return _close();
    if (session.refused) return _upgrade();
    if (session.step == VoiceStep.review) {
      final result = session.draft!;
      if (session.share) {
        unawaited(
          showTopToast(
            context,
            tr(
              result.shared
                  ? 'logging.voice.shared'
                  : 'logging.voice.notShared',
            ),
            variant:
                result.shared ? TopToastVariant.success : TopToastVariant.error,
          ),
        );
      }
      if (withVoiceText(widget.request.previous, result.text) != null) {
        return _close(result.text);
      }
      editor.text = result.text;
    }
    if (session.problem == VoiceProblem.consent) {
      aiConsentRefusalMayAsk(ref, asked: true);
    }
    setState(() {});
  }

  void _close([String? text]) {
    if (!mounted || closed) return;
    if (text != null && !session.checkCurrent()) return;
    final merged =
        text == null ? null : withVoiceText(widget.request.previous, text);
    final track = session.track;
    final unedited = text != null && text == session.draft?.text;
    closed = true;
    session.close(accepted: text);
    widget.onFinish(merged, unedited ? () => track({'stage': 'edited'}) : null);
  }

  void _upgrade() {
    final routerContext = Navigator.of(context).context;
    _close();
    openPaywall(routerContext);
  }

  bool get _cancelOnHide =>
      session.step == VoiceStep.checking ||
      session.step == VoiceStep.waiting ||
      session.step == VoiceStep.recording;

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final hidden =
        state == AppLifecycleState.paused || state == AppLifecycleState.hidden;
    if (state == AppLifecycleState.detached ||
        (hidden && _cancelOnHide) ||
        (state == AppLifecycleState.inactive &&
            session.step == VoiceStep.recording)) {
      _close();
    }
  }

  @override
  void dispose() {
    closed = true;
    WidgetsBinding.instance.removeObserver(this);
    session.dispose();
    editor.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(signedInUserIdProvider, (_, next) {
      if (next != widget.request.userId) _close();
    });
    final visible =
        (ModalRoute.isCurrentOf(context) ?? true) &&
        TickerMode.valuesOf(context).enabled;
    if ((!visible && _cancelOnHide) ||
        (session.step != VoiceStep.failed && !_current())) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted || closed) return;
        if (!visible && _cancelOnHide) return _close();
        session.checkCurrent();
      });
    }
    return PopScope<Object?>(
      canPop: false,
      onPopInvokedWithResult: (popped, _) {
        if (!popped) _close();
      },
      child: VoiceSteps(
        session: session,
        editor: editor,
        previous: widget.request.previous,
        details: details,
        onInfo: () => setState(() => details = !details),
        onUse: () => _close(editor.text.trim()),
        onClose: _close,
        onUpgrade: _upgrade,
      ),
    );
  }
}
