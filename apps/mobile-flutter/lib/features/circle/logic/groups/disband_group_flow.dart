import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_providers.dart';

Future<bool> disbandGroupFlow(
  BuildContext context,
  ChatGroupDetail group, {
  VoidCallback? onConfirmed,
  Future<void> Function()? onDeleted,
}) async {
  final route = ModalRoute.of(context);
  if (route?.isCurrent != true) return false;
  final container = ProviderScope.containerOf(context, listen: false);
  final viewer = container.read(signedInUserIdProvider);
  final yes = await showKalloConfirm(
    context,
    title: tr(
      'groups.info.disbandTitle',
      namedArgs: {'name': group.name ?? ''},
    ),
    description: tr('groups.info.disbandBody'),
    confirmLabel: tr('groups.info.disbandConfirm'),
    cancelLabel: tr('common.cancel'),
    destructive: true,
  );
  if (!yes ||
      !context.mounted ||
      route?.isCurrent != true ||
      container.read(signedInUserIdProvider) != viewer) {
    return false;
  }
  onConfirmed?.call();
  try {
    await disbandGroup(
      container,
      group.id,
      onDeleted: () async {
        if (container.read(signedInUserIdProvider) != viewer) return;
        final selected = container.read(circleSelectedViewProvider.notifier);
        if (selected.state == group.id) selected.state = null;
        await onDeleted?.call();
      },
    );
  } catch (_) {
    if (context.mounted) {
      showTopToast(
        context,
        tr('groups.info.disbandError'),
        variant: TopToastVariant.error,
      );
    }
    return false;
  }
  return true;
}
