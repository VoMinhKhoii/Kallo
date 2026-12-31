import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../theme/calm_tokens.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_access/readable_feed.dart';
import '../../logic/group_flows.dart';
import '../../logic/groups/group_access.dart';
import '../groups/info/group_info_sheet.dart';

final _memberCount = Provider.autoDispose.family<int?, String>((ref, groupId) {
  final detail = chatGroupDetailProvider(groupId);
  int? count(ChatGroupDetail? group) =>
      group != null && group.kind == 'group' ? group.members.length : null;
  ref.listen(detail, (_, next) {
    if (isGroupAccessLost(next)) {
      ref.state = null;
    } else if (next is AsyncData<ChatGroupDetail>) {
      ref.state = count(next.value);
    }
  });
  return count(ref.read(detail).asData?.value);
});

class GroupMemberActions extends ConsumerWidget {
  const GroupMemberActions({super.key, required this.groupId});

  final String groupId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(_memberCount(groupId));
    if (count == null ||
        ref.watch(readableFeedProvider(groupId)).asData == null) {
      return const SizedBox.shrink();
    }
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
                tr('groups.info.membersLabel', namedArgs: {'count': '$count'}),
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
