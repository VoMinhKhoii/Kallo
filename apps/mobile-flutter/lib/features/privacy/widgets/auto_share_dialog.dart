import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/toast/top_toast.dart';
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
  bool _saving = false;
  bool _failed = false;

  Future<void> _choose(bool enabled) async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final stored = await ref
          .read(autoShareChoiceProvider.notifier)
          .record(enabled);
      if (mounted) Navigator.of(context).pop(stored);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _failed = true;
      });
      showTopToast(
        context,
        tr('settings.sharing.error'),
        variant: TopToastVariant.error,
      );
    }
  }

  void _dismiss() {
    if (_saving) return;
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
      busy: _saving,
      onAccept: () => _choose(true),
      onDecline: () => _choose(false),
    ),
  );
}
