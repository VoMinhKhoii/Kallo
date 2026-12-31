import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../data/chat_group_providers.dart';
import '../../logic/group_flows.dart';
import '../groups/info/group_info_sheet.dart';

class GroupMemberActions extends ConsumerWidget {
  const GroupMemberActions({super.key, required this.groupId});

  final String groupId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final group = ref.watch(chatGroupDetailProvider(groupId)).asData?.value;
    if (group == null || group.kind != 'group') return const SizedBox.shrink();
    final style = TextButton.styleFrom(
      foregroundColor: kInk,
      textStyle: dashMeta(color: kInk, weight: FontWeight.w500),
      padding: const EdgeInsets.symmetric(horizontal: 8),
      minimumSize: const Size(44, 44),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: SizedBox(
        width: double.infinity,
        child: Wrap(
          alignment: WrapAlignment.spaceBetween,
          spacing: 4,
          children: [
            TextButton.icon(
              style: style,
              icon: const Icon(LucideIcons.users300, size: 16),
              label: Text(
                tr(
                  'groups.info.membersLabel',
                  namedArgs: {'count': '${group.members.length}'},
                ),
              ),
              onPressed: () => showGroupInfoSheet(context, groupId),
            ),
            TextButton.icon(
              style: style,
              icon: const Icon(LucideIcons.userPlus300, size: 16),
              label: Text(tr('groups.info.addPeople')),
              onPressed:
                  () => showGroupInfoSheet(
                    context,
                    groupId,
                    initial: GroupSheetLevel.add,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}
