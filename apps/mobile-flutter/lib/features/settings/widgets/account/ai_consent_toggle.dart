import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../shared/widgets/form/kallo_switch.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../privacy/data/ai_consent_providers.dart';
import '../../../privacy/widgets/ai_consent_dialog.dart';

class AiConsentToggle extends ConsumerStatefulWidget {
  const AiConsentToggle({super.key});

  @override
  ConsumerState<AiConsentToggle> createState() => _AiConsentToggleState();
}

class _AiConsentToggleState extends ConsumerState<AiConsentToggle> {
  bool _asking = false;
  bool _stillOn = false;

  AiConsentWithdrawalState get _withdrawal =>
      ref.read(aiConsentWithdrawalProvider.notifier);

  Future<void> _toggle(bool consented) async {
    if (consented) return _ask();
    setState(() => _stillOn = false);
    _settled(await _withdrawal.withdraw());
  }

  Future<void> _ask() async {
    if (_asking) return;
    _asking = true;
    setState(() => _stillOn = false);
    try {
      await showAiConsentDialog(context);
    } finally {
      _asking = false;
    }
  }

  Future<void> _verify() async => _settled(await _withdrawal.verify());

  void _settled(AiConsentWithdrawalResult? result) {
    if (!mounted || result == null) return;
    setState(() => _stillOn = result == AiConsentWithdrawalResult.stillOn);
  }

  @override
  Widget build(BuildContext context) {
    final withdrawal = ref.watch(aiConsentWithdrawalProvider);
    final bool onRecord = ref.watch(aiConsentOnRecordProvider);
    final stillOn = _stillOn && onRecord;
    final checking = withdrawal == AiConsentWithdrawal.checking;
    final unknown = checking || withdrawal == AiConsentWithdrawal.unknown;
    final turningOff = withdrawal == AiConsentWithdrawal.turningOff;
    final subline = tr(
      turningOff
          ? 'settings.aiConsent.turningOff'
          : stillOn
          ? 'settings.aiConsent.stillOn'
          : 'settings.aiConsent.subline',
    );
    final Widget? trailing = switch (withdrawal) {
      AiConsentWithdrawal.turningOff => CupertinoActivityIndicator(
        radius: 9,
        color: kInkMuted,
      ),
      AiConsentWithdrawal.unknown || AiConsentWithdrawal.checking => null,
      AiConsentWithdrawal.idle => KalloSwitch(
        value: onRecord,
        onChanged: _toggle,
        semanticLabel: tr('settings.aiConsent.label'),
      ),
    };
    return Semantics(
      liveRegion: !unknown && (stillOn || turningOff),
      container: true,
      child: ListRow(
        icon: LucideIcons.brainCircuit300,
        label: tr('settings.aiConsent.label'),
        subline: subline,
        sublineColor: stillOn ? KalloColors.danger : null,
        status:
            unknown
                ? AdjacentRetry(
                  message: tr('settings.aiConsent.unknown'),
                  action: tr('settings.aiConsent.checkAgain'),
                  busy: checking,
                  padding: ListRow.statusPadding,
                  onRetry: _verify,
                )
                : turningOff || stillOn
                ? null
                : Padding(
                  padding: const EdgeInsets.only(
                    top: KalloSpacing.sp1,
                    bottom: KalloSpacing.sp2,
                  ),
                  child: Text(subline, style: dashMeta()),
                ),
        trailing: trailing,
      ),
    );
  }
}
