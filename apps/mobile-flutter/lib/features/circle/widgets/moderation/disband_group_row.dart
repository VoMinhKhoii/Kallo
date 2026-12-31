import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_providers.dart';

class DisbandGroupRow extends ConsumerStatefulWidget {
  const DisbandGroupRow({required this.group, super.key});
  final ChatGroupDetail group;
  @override
  ConsumerState<DisbandGroupRow> createState() => _DisbandGroupRowState();
}

class _DisbandGroupRowState extends ConsumerState<DisbandGroupRow> {
  bool _deleting = false;
  Future<void> _confirm() async {
    if (_deleting) return;
    final sheet = ModalRoute.of(context);
    if (sheet?.isCurrent != true) return;
    final group = widget.group;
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
        !mounted ||
        _deleting ||
        sheet?.isCurrent != true ||
        container.read(signedInUserIdProvider) != viewer) {
      return;
    }
    setState(() => _deleting = true);
    try {
      await disbandGroup(container, group.id);
    } catch (_) {
      if (!mounted) return;
      setState(() => _deleting = false);
      showTopToast(
        context,
        tr('groups.info.disbandError'),
        variant: TopToastVariant.error,
      );
      return;
    }
    if (container.read(signedInUserIdProvider) != viewer) return;
    final selected = container.read(circleSelectedViewProvider.notifier);
    if (selected.state == group.id) selected.state = null;
    if (sheet != null && sheet.isCurrent) {
      sheet.navigator?.pop();
      await sheet.completed;
    }
    container.invalidate(chatGroupDetailProvider(group.id));
    container.invalidate(sharedMealFeedProvider(group.id));
  }

  @override
  Widget build(BuildContext context) => GroupedListCard(
    children: [
      ListRow(
        icon: LucideIcons.trash2300,
        label: tr('groups.info.disband'),
        danger: true,
        onTap: _deleting ? null : _confirm,
      ),
    ],
  );
}
