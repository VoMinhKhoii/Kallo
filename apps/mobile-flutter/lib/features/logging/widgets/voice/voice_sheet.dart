import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/analytics/analytics.dart';
import '../../../../services/analytics/analytics_events.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../services/voice/meal_voice_api.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../privacy/logic/ai_consent_gate.dart';
import '../../logic/voice/voice_recorder.dart';
import '../../logic/voice/voice_session.dart';
import '../composer/meal_input.dart';
import 'voice_steps.dart';

Future<void> showVoiceInput(
  BuildContext context,
  WidgetRef ref,
  MealInputController controller, {
  bool Function()? current,
}) async {
  final userId = ref.read(signedInUserIdProvider);
  if (userId == null) return;
  final before = controller.getText();
  bool isCurrent() =>
      context.mounted &&
      userId == ref.read(signedInUserIdProvider) &&
      (current?.call() ?? true) &&
      controller.getText() == before;
  FocusScope.of(context).unfocus();
  final result = await showNhamSheet<String>(
    context,
    builder:
        (_) =>
            VoiceSheet(userId: userId, previous: before, isCurrent: isCurrent),
  );
  if (result == null || !context.mounted || !isCurrent()) return;
  final merged = withVoiceText(before, result);
  if (merged != null) controller.setText(merged);
}

class VoiceSheet extends ConsumerStatefulWidget {
  const VoiceSheet({
    super.key,
    required this.userId,
    required this.previous,
    required this.isCurrent,
  });

  final String userId;
  final String previous;
  final bool Function() isCurrent;

  @override
  ConsumerState<VoiceSheet> createState() => _VoiceSheetState();
}

class _VoiceSheetState extends ConsumerState<VoiceSheet>
    with WidgetsBindingObserver {
  late final VoiceSession session;
  final editor = TextEditingController();
  bool closed = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final analytics = ref.read(analyticsProvider);
    session = VoiceSession(
      userId: widget.userId,
      isCurrent: widget.isCurrent,
      api: ref.read(mealVoiceApiProvider),
      createRecorder: ref.read(voiceRecorderFactoryProvider),
      track:
          (properties) => analytics.capture(
            AnalyticsEvents.voiceMeal,
            properties: properties,
          ),
    )..addListener(_update);
    unawaited(session.open());
  }

  void _update() {
    if (!mounted || closed) return;
    if (session.step == VoiceStep.review) editor.text = session.draft!.text;
    if (session.step == VoiceStep.waiting) editor.clear();
    if (session.problem == VoiceProblem.consent) {
      aiConsentRefusalMayAsk(ref, asked: true);
    }
    setState(() {});
  }

  Future<bool> _consent() async {
    final allowed = await ensureAiConsent(context, ref);
    final state = WidgetsBinding.instance.lifecycleState;
    if (state != AppLifecycleState.resumed) _close();
    return allowed && !closed;
  }

  void _close([String? text]) {
    if (!mounted || closed) return;
    closed = true;
    session.close(accepted: text);
    final route = ModalRoute.of(context);
    if (route == null || !route.isActive) return;
    if (route.isCurrent) {
      Navigator.of(context).pop(text);
    } else {
      route.navigator?.removeRoute(route);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final step = session.step;
    final hidden =
        state == AppLifecycleState.paused || state == AppLifecycleState.hidden;
    final cancelOnHide =
        step == VoiceStep.checking ||
        step == VoiceStep.intro ||
        step == VoiceStep.waiting ||
        step == VoiceStep.recording;
    if (state == AppLifecycleState.detached ||
        (hidden && cancelOnHide) ||
        (state == AppLifecycleState.inactive && step == VoiceStep.recording)) {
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
      if (next != widget.userId) _close();
    });
    return PopScope<String>(
      onPopInvokedWithResult: (popped, result) {
        if (popped) {
          closed = true;
          session.close(accepted: result);
        }
      },
      child: KalloSheetSurface(
        scrollable: true,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            KalloSheetHeader(
              title: tr(
                session.step == VoiceStep.review
                    ? 'logging.voice.review'
                    : 'logging.voice.title',
              ),
              onClose: _close,
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                KalloSpacing.sp5,
                0,
                KalloSpacing.sp5,
                KalloSpacing.sp4 + MediaQuery.viewPaddingOf(context).bottom,
              ),
              child: VoiceSteps(
                session: session,
                editor: editor,
                previous: widget.previous,
                record: () => session.start(_consent),
                onUse: () {
                  if (session.checkCurrent()) _close(editor.text.trim());
                },
                onClose: _close,
                onUpgrade: () {
                  final routerContext = Navigator.of(context).context;
                  _close();
                  openPaywall(routerContext);
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
