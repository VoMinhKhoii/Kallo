import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/logic/legal_links.dart';
import '../../../shared/widgets/toast/top_toast.dart';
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

  Future<void> _allow() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final stored = await ref
          .read(aiConsentRecordProvider.notifier)
          .record(true);
      if (mounted) Navigator.of(context).pop(stored);
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      showTopToast(
        context,
        tr('logging.aiConsent.error'),
        variant: TopToastVariant.error,
      );
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_saving,
    child: ChoiceDialog(
      title: tr('logging.aiConsent.title'),
      body: tr('logging.aiConsent.body'),
      note: tr('logging.aiConsent.shared'),
      linkLabel: tr('logging.aiConsent.privacyLink'),
      onLink:
          () => openLegalPage(
            context,
            privacyUrlFor(context.locale.languageCode),
          ),
      acceptLabel: tr('logging.aiConsent.continue'),
      declineLabel: tr('logging.aiConsent.notNow'),
      busy: _saving,
      onAccept: _allow,
      onDecline: () => Navigator.of(context).pop(false),
    ),
  );
}
