import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlements_provider.dart';
import '../../../../services/voice/meal_voice_api.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/voice/voice_session.dart';
import '../composer/bar/round_button.dart';
import '../composer/bar/send_fill.dart';
import 'recording_timer.dart';
import 'voice_details.dart';

class VoiceSteps extends ConsumerWidget {
  const VoiceSteps({
    super.key,
    required this.session,
    required this.editor,
    required this.previous,
    required this.onUse,
    required this.onClose,
    required this.onUpgrade,
    required this.details,
    required this.onInfo,
  });

  final VoiceSession session;
  final TextEditingController editor;
  final String previous;
  final bool details;
  final VoidCallback onInfo;
  final VoidCallback onUse;
  final VoidCallback onClose;
  final VoidCallback onUpgrade;

  String _label(String key) => tr('logging.voice.$key');

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final step = session.step;
    final changed = session.problem == VoiceProblem.changed;
    final offerPlans =
        session.problem == VoiceProblem.paid &&
        ref
                .watch(entitlementsProvider(session.userId))
                .asData
                ?.value
                .purchasesEnabled ==
            true;
    final showDetails =
        session.canSend && (details || session.share) ||
        step == VoiceStep.review ||
        changed && editor.text.isNotEmpty;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showDetails)
          Flexible(
            child: VoiceDetails(
              session: session,
              previous: previous,
              editor: editor,
              onUse: onUse,
              details: details,
            ),
          ),
        Padding(
          padding: const EdgeInsets.all(KalloSpacing.sp1),
          child: Row(
            children: [
              ComposerRoundButton(
                label: _label(
                  step == VoiceStep.sending || changed ? 'close' : 'cancel',
                ),
                onTap: onClose,
                child: Icon(
                  LucideIcons.x300,
                  color: KalloColors.text,
                  size: KalloIcons.action,
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: KalloSpacing.sp2,
                  ),
                  child: _status(),
                ),
              ),
              if (offerPlans)
                CupertinoButton(
                  onPressed: onUpgrade,
                  padding: const EdgeInsets.symmetric(
                    horizontal: KalloSpacing.sp3,
                  ),
                  child: Text(
                    _label('plans'),
                    style: dashMeta(color: KalloColors.text),
                  ),
                ),
              if (session.canSend) ...[
                Semantics(
                  label: _label('info'),
                  expanded: details,
                  child: CupertinoButton(
                    padding: EdgeInsets.zero,
                    onPressed: onInfo,
                    child: Icon(
                      LucideIcons.info300,
                      size: KalloIcons.tertiary,
                      color: details ? KalloColors.text : KalloColors.textMuted,
                    ),
                  ),
                ),
                ComposerRoundButton(
                  label: _label('send'),
                  onTap: session.transcribe,
                  child: DecoratedBox(
                    decoration: SendFill.disc,
                    child: Icon(
                      LucideIcons.check400,
                      size: KalloIcons.action,
                      color: SendFill.glyph,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _status() {
    final step = session.step;
    if (step == VoiceStep.recording) {
      return RecordingTimer(levels: session.levels);
    }
    if (step == VoiceStep.asking) {
      return Text(_label('open'), style: dashMeta());
    }
    if (step == VoiceStep.review) return const SizedBox.shrink();
    final message = switch (step) {
      VoiceStep.failed => 'error.${session.problem!.name}',
      VoiceStep.sending when session.share => 'sendingShared',
      VoiceStep.declined => 'checking',
      _ => step.name,
    };
    final pending = step != VoiceStep.ready && step != VoiceStep.failed;
    return Semantics(
      liveRegion: true,
      child: Row(
        spacing: KalloSpacing.sp2,
        children: [
          if (pending) const CupertinoActivityIndicator(),
          Expanded(
            child: Text(
              _label(message),
              style: dashMeta(
                color: pending ? KalloColors.textMuted : KalloColors.text,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
