import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../data/chat_group_providers.dart';
import '../../logic/group_flows.dart';
import '../../screens/circle_manage_screen.dart';

class GroupListButton extends ConsumerWidget {
  const GroupListButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final groups = ref.watch(chatGroupsProvider).valueOrNull;
    if (groups == null) return const SizedBox.shrink();
    final count = groups.where((group) => group.kind == 'group').length;
    return TextButton(
      style: TextButton.styleFrom(
        foregroundColor: kInk,
        textStyle: dashMeta(color: kInk, weight: FontWeight.w500),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        minimumSize: const Size(44, 44),
      ),
      onPressed:
          () => openCircleManager(context, initialTab: CircleManageTab.circle),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            tr(
              'groups.switcher.groupsCount',
              namedArgs: {'count': count.toString()},
            ),
          ),
          const SizedBox(width: 4),
          const Icon(LucideIcons.chevronRight300, size: 16),
        ],
      ),
    );
  }
}
