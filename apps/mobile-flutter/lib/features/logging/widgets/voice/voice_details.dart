import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/voice/voice_session.dart';

class VoiceDetails extends StatelessWidget {
  const VoiceDetails({
    super.key,
    required this.session,
    required this.previous,
    required this.editor,
    required this.onUse,
    required this.details,
  });

  final VoiceSession session;
  final String previous;
  final TextEditingController editor;
  final VoidCallback onUse;
  final bool details;

  String _label(String key) => tr('logging.voice.$key');

  @override
  Widget build(BuildContext context) {
    final step = session.step;
    final changed = step == VoiceStep.failed;
    return ConstrainedBox(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.4,
      ),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          KalloSpacing.sp5,
          KalloSpacing.sp4,
          KalloSpacing.sp5,
          KalloSpacing.sp2,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: KalloSpacing.sp3,
          children: [
            if (session.canSend && !details && session.share)
              Text(_label('sharing'), style: dashMeta()),
            if (session.canSend && details) ...[
              Text(
                _label('disclosure'),
                style: dashMeta(color: KalloColors.textSoft),
              ),
              if (session.canShare)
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
            ],
            if (step == VoiceStep.review ||
                changed && editor.text.isNotEmpty) ...[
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
          ],
        ),
      ),
    );
  }
}
