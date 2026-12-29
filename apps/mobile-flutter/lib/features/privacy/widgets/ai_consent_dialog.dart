import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/logic/legal_links.dart';
import '../../../shared/widgets/dialog/kallo_confirm_actions.dart';
import '../data/ai_consent_providers.dart';
import 'choice_dialog.dart';

Future<bool> showAiConsentDialog(BuildContext context) async {
  final agreed = await showChoiceDialog<bool>(
    context,
    (_) => const AiConsentDialog(),
  );
  return agreed ?? false;
}

class AiConsentDialog extends ConsumerStatefulWidget {
  const AiConsentDialog({super.key});

  @override
  ConsumerState<AiConsentDialog> createState() => _AiConsentDialogState();
}

class _AiConsentDialogState extends ConsumerState<AiConsentDialog> {
  bool _saving = false;
  bool _failed = false;
  late final bool _outdated = ref.read(aiConsentOutdatedProvider);

  Future<void> _allow() async {
    if (_saving) return;
    setState(() {
      _saving = true;
      _failed = false;
    });
    final stored = await ref.read(aiConsentRecordProvider.notifier).grant();
    if (!mounted) return;
    if (stored) return Navigator.of(context).pop(true);
    setState(() {
      _saving = false;
      _failed = true;
    });
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_saving,
    child: ChoiceDialog(
      title: tr('logging.aiConsent.title'),
      body: [
        if (_outdated) tr('logging.aiConsent.updated'),
        tr('logging.aiConsent.body'),
      ].join(' '),
      note: tr('logging.aiConsent.shared'),
      linkLabel: tr('logging.aiConsent.privacyLink'),
      onLink:
          () => openLegalPage(
            context,
            privacyUrlFor(context.locale.languageCode),
          ),
      acceptLabel: tr('logging.aiConsent.continue'),
      declineLabel: tr('logging.aiConsent.notNow'),
      saving: _saving ? KalloConfirmAnswer.confirm : null,
      error: _failed ? tr('logging.aiConsent.error') : null,
      onAccept: _allow,
      onDecline: () => Navigator.of(context).pop(false),
    ),
  );
}
