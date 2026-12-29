import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlements_provider.dart';
import '../../../../services/voice/meal_voice_api.dart';
import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/voice/voice_session.dart';
import 'recording_timer.dart';

class VoiceSteps extends ConsumerWidget {
  const VoiceSteps({
    super.key,
    required this.session,
    required this.editor,
    required this.previous,
    required this.record,
    required this.onUse,
    required this.onClose,
    required this.onUpgrade,
  });

  final VoiceSession session;
  final TextEditingController editor;
  final String previous;
  final VoidCallback record;
  final VoidCallback onUse;
  final VoidCallback onClose;
  final VoidCallback onUpgrade;

  String _label(String key) => tr('logging.voice.$key');

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final step =
        session.step == VoiceStep.asking ? VoiceStep.checking : session.step;
    final changed = session.problem == VoiceProblem.changed;
    final offerPlans =
        session.problem == VoiceProblem.paid &&
        ref
                .watch(entitlementsProvider(session.userId))
                .asData
                ?.value
                .purchasesEnabled ==
            true;
    final again = step == VoiceStep.ready || step == VoiceStep.review;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      spacing: KalloSpacing.sp4,
      children: [
        if (step == VoiceStep.intro || step == VoiceStep.ready) ...[
          Text(_label(step.name), style: dashBody()),
          Text(
            _label('disclosure'),
            style: dashMeta(color: KalloColors.textSoft),
          ),
        ],
        if (step == VoiceStep.ready && session.canShare)
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => session.chooseShare(!session.share),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: KalloSpacing.sp2,
              children: [
                CupertinoCheckbox(
                  value: session.share,
                  activeColor: KalloColors.accent,
                  onChanged: (v) => session.chooseShare(v == true),
                  semanticLabel: _label('share'),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: KalloSpacing.sp1,
                    children: [
                      Text(_label('share'), style: dashBody()),
                      Text(_label('shareHint'), style: dashMeta()),
                    ],
                  ),
                ),
              ],
            ),
          ),
        if (step == VoiceStep.recording) const RecordingTimer(),
        if (step == VoiceStep.failed)
          Text(_label('error.${session.problem!.name}'), style: dashBody()),
        if ({
          VoiceStep.checking,
          VoiceStep.waiting,
          VoiceStep.preparing,
          VoiceStep.sending,
        }.contains(step))
          Semantics(
            liveRegion: true,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              spacing: KalloSpacing.sp2,
              children: [
                const CupertinoActivityIndicator(),
                Flexible(
                  child: Text(
                    _label(
                      step == VoiceStep.sending && session.share
                          ? 'sendingShared'
                          : step.name,
                    ),
                    style: dashBody(),
                  ),
                ),
              ],
            ),
          ),
        if (step == VoiceStep.review ||
            (changed && editor.text.isNotEmpty)) ...[
          Text(_label(changed ? 'copy' : 'hint'), style: dashBody()),
          CupertinoTextField(
            readOnly: changed,
            controller: editor,
            minLines: 3,
            maxLines: 6,
            style: dashBody(),
            padding: const EdgeInsets.all(KalloSpacing.sp3),
            decoration: BoxDecoration(
              border: Border.all(color: KalloColors.border),
              borderRadius: BorderRadius.circular(KalloSpacing.sp3),
            ),
            cursorColor: KalloColors.accent,
            keyboardType: TextInputType.multiline,
            textInputAction: TextInputAction.newline,
          ),
        ],
        if (step == VoiceStep.review) ...[
          if (session.share)
            Text(
              _label(session.draft?.shared == true ? 'shared' : 'notShared'),
              style: dashMeta(),
            ),
          ValueListenableBuilder<TextEditingValue>(
            valueListenable: editor,
            builder: (_, value, _) {
              final valid = withVoiceText(previous, value.text) != null;
              return Column(
                spacing: KalloSpacing.sp2,
                children: [
                  if (!valid && value.text.trim().isNotEmpty)
                    Text(
                      _label('over'),
                      style: dashMeta(color: KalloColors.danger),
                    ),
                  KalloButton(
                    title: _label('use'),
                    onPressed: onUse,
                    disabled: !valid,
                  ),
                ],
              );
            },
          ),
        ],
        if (step == VoiceStep.intro)
          KalloButton(
            title: _label('start'),
            onPressed: record,
            icon: LucideIcons.mic300,
          ),
        if (step == VoiceStep.recording)
          KalloButton(
            title: _label('stop'),
            onPressed: session.stop,
            icon: LucideIcons.square300,
          ),
        if (step == VoiceStep.ready)
          KalloButton(title: _label('send'), onPressed: session.transcribe),
        if (offerPlans)
          KalloButton(title: _label('plans'), onPressed: onUpgrade),
        CupertinoButton(
          padding: EdgeInsets.zero,
          onPressed: again ? record : onClose,
          child: Text(
            _label(
              again
                  ? 'retry'
                  : step == VoiceStep.sending || changed
                  ? 'close'
                  : 'cancel',
            ),
            style: dashBody(),
          ),
        ),
      ],
    );
  }
}
