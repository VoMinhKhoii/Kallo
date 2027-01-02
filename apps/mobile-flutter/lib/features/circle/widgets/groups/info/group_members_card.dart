import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../models/social/chat_group.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../data/local_blocks.dart';
import '../../../data/requests/friend_requests.dart';
import '../../moderation/friend_request_action.dart';
import 'group_member_row.dart';
import 'group_person_row.dart';
import 'group_rows_card.dart';

import '../../links/owner_group_link.dart';

/// The members as one grouped card: "Add members" first, then each person —
/// the owner (and nobody else) able to swipe someone out.
class GroupMembersCard extends ConsumerWidget {
  const GroupMembersCard({
    required this.group,
    required this.selfId,
    required this.onAdd,
    required this.onRemove,
    required this.onRemoved,
    super.key,
  });

  final ChatGroupDetail group;

  /// The signed-in user, so their own row reads "You" and never swipes.
  final String? selfId;

  final VoidCallback onAdd;
  final Future<bool> Function(ChatGroupMember member) onRemove;
  final ValueChanged<String> onRemoved;

  String? _role(ChatGroupMember member) {
    final parts = [
      if (member.userId == selfId) tr('groups.info.you'),
      if (member.role == 'owner') tr('groups.info.owner'),
    ];
    return parts.isEmpty ? null : parts.join(' · ');
  }

  bool _removable(ChatGroupMember member) =>
      group.myRole == 'owner' &&
      member.role != 'owner' &&
      member.userId != selfId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final roster =
        group.kind == 'group' && selfId != null
            ? ref.watch(friendRequestRosterProvider).asData?.value
            : null;
    final blocked = ref.watch(localBlocksProvider);
    Widget? requestFor(ChatGroupMember member) {
      final edge =
          roster?.where((e) => e.profile.userId == member.userId).firstOrNull;
      final showAction =
          roster != null &&
          member.userId != selfId &&
          member.handle.isNotEmpty &&
          !member.blockedByMe &&
          !member.removedByMe &&
          !blocked.hides(member.userId, member) &&
          (edge == null ||
              edge.status == 'pending' &&
                  (edge.direction == 'incoming' ||
                      edge.direction == 'outgoing'));
      if (!showAction) return null;
      return Padding(
        padding: const EdgeInsets.only(right: KalloSpacing.sp3),
        child: FriendRequestAction(
          key: ValueKey(edge?.friendshipId ?? group.id),
          profile: member,
          groupId: edge == null ? group.id : null,
          edge: edge,
        ),
      );
    }

    return GroupRowsCard(
      label: tr('groups.info.membersHeading'),
      showDividers: true,
      rows: [
        GroupPersonRow(
          leading: DecoratedBox(
            decoration: BoxDecoration(color: kTrack, shape: BoxShape.circle),
            child: Icon(
              LucideIcons.plus300,
              size: KalloIcons.tertiary,
              color: kInk,
            ),
          ),
          label: tr('groups.info.addMembers'),
          trailing: Icon(
            LucideIcons.chevronRight300,
            size: KalloIcons.tertiary,
            color: kInkMuted,
          ),
          onTap: onAdd,
        ),
        if (group.myRole == 'owner' && group.kind == 'group')
          OwnerGroupLink(
            key: ValueKey(group.id),
            groupId: group.id,
            groupName: group.name ?? '',
          ),
        for (final member in group.members)
          Row(
            key: ValueKey(member.userId),
            children: [
              Expanded(
                child: GroupMemberRow(
                  profile: member,
                  role: _role(member),
                  onRemove: _removable(member) ? () => onRemove(member) : null,
                  onRemoved: () => onRemoved(member.userId),
                ),
              ),
              if (requestFor(member) case final action?) action,
            ],
          ),
      ],
    );
  }
}
