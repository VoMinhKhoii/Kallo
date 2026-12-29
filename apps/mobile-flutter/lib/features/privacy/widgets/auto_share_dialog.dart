import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/dialog/kallo_confirm_actions.dart';
import '../data/auto_share_choice_providers.dart';
import 'choice_dialog.dart';

Future<bool?> showAutoShareDialog(BuildContext context) =>
    showChoiceDialog<bool>(context, (_) => const AutoShareDialog());

class AutoShareDialog extends ConsumerStatefulWidget {
  const AutoShareDialog({super.key});

  @override
  ConsumerState<AutoShareDialog> createState() => _AutoShareDialogState();
}

class _AutoShareDialogState extends ConsumerState<AutoShareDialog> {
  KalloConfirmAnswer? _saving;
  bool _failed = false;

  Future<void> _choose(bool enabled) async {
    if (_saving != null) return;
    setState(() {
      _saving =
          enabled ? KalloConfirmAnswer.confirm : KalloConfirmAnswer.cancel;
      _failed = false;
    });
    final stored = await ref
        .read(autoShareChoiceProvider.notifier)
        .choose(enabled);
    if (!mounted) return;
    if (stored != null) return Navigator.of(context).pop(stored);
    setState(() {
      _saving = null;
      _failed = true;
    });
  }

  void _dismiss() {
    if (_saving != null) return;
    if (_failed) {
      Navigator.of(context).pop();
      return;
    }
    _choose(false);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (didPop, _) {
      if (!didPop) _dismiss();
    },
    child: ChoiceDialog(
      title: tr('logging.autoShare.title'),
      body: tr('logging.autoShare.body'),
      note: tr('logging.autoShare.note'),
      acceptLabel: tr('logging.autoShare.enable'),
      declineLabel: tr('logging.autoShare.keepPrivate'),
      saving: _saving,
      error: _failed ? tr('settings.sharing.error') : null,
      onAccept: () => _choose(true),
      onDecline: () => _choose(false),
    ),
  );
}
