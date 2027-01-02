import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../logic/group_permissions.dart';
import '../../../logic/groups/transfer_group_flow.dart';

import '../../../../../models/social/chat_group.dart';
import '../../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../../shared/widgets/list/list_row.dart';
import '../../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../moderation/disband_group_row.dart';
import '../group_face_cluster.dart';
import 'group_hero.dart';
import 'group_members_card.dart';

/// The group sheet's first level, laid out as iOS lays out a group's info:
/// grouped white cards on the canvas — the members (with "Add members" as
/// their first row), then "Leave group" alone in a red row of its own.
class GroupInfoPage extends ConsumerStatefulWidget {
  const GroupInfoPage({
    required this.group,
    required this.selfId,
    required this.onAdd,
    required this.onRename,
    required this.onRemove,
    required this.onRemoved,
    required this.onLeave,
    super.key,
  });

  final ChatGroupDetail group;
  final String? selfId;
  final VoidCallback onAdd;
  final VoidCallback onRename;
  final Future<bool> Function(ChatGroupMember member) onRemove;
  final ValueChanged<String> onRemoved;

  final VoidCallback? onLeave;

  @override
  ConsumerState<GroupInfoPage> createState() => _GroupInfoPageState();
}

class _GroupInfoPageState extends ConsumerState<GroupInfoPage> {
  bool _busy = false;

  Future<void> _transfer() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await transferGroupFlow(context, ref, widget.group, closeSheet: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final group = widget.group;
    final isOwner = group.myRole == 'owner';
    final transfer = groupActionsFor(group).transfer;
    final canDelete = isOwner && group.kind == 'group';
    final alone = canDelete && group.members.length == 1;
    final canSwipe = isOwner && group.members.length > 1;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // The faces ride IN the header row, centred between the close circle
        // and its mirror, so the sheet does not open on an empty band above
        // them (owner review, 2026-09-29).
        KalloSheetHeader(
          // 8pt down: the grabber sits 8–13pt from the top, and the row
          // starts at 12, so the faces would otherwise touch it.
          titleWidget: Padding(
            padding: const EdgeInsets.only(top: KalloSpacing.sp2),
            child: GroupFaceCluster(
              members: group.members,
              size: 56,
              ringColor: kPage,
            ),
          ),
        ),
        Flexible(
          child: SingleChildScrollView(
            physics: const ClampingScrollPhysics(),
            padding: EdgeInsets.fromLTRB(
              KalloSpacing.sp4,
              0,
              KalloSpacing.sp4,
              KalloSpacing.sp6 + MediaQuery.paddingOf(context).bottom,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                GroupHero(
                  group: group,
                  onRename: isOwner ? widget.onRename : null,
                ),
                const SizedBox(height: KalloSpacing.sp6),
                GroupMembersCard(
                  group: group,
                  selfId: widget.selfId,
                  onAdd: widget.onAdd,
                  onRemove: widget.onRemove,
                  onRemoved: widget.onRemoved,
                ),
                if (canSwipe)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      KalloSpacing.sp4,
                      KalloSpacing.sp2,
                      KalloSpacing.sp4,
                      0,
                    ),
                    child: Text(tr('groups.info.swipeHint'), style: dashMeta()),
                  ),
                if (!alone && (widget.onLeave != null || transfer)) ...[
                  const SizedBox(height: KalloSpacing.sp6),
                  GroupedListCard(
                    children: [
                      ListRow(
                        icon: LucideIcons.logOut300,
                        label: tr(
                          transfer
                              ? 'groups.feed.transferLeave'
                              : 'groups.feed.leave',
                        ),
                        danger: true,
                        busy: _busy && ModalRoute.isCurrentOf(context) == true,
                        onTap: transfer ? _transfer : widget.onLeave,
                      ),
                    ],
                  ),
                ],
                if (canDelete) ...[
                  SizedBox(height: alone ? KalloSpacing.sp6 : KalloSpacing.sp4),
                  DisbandGroupRow(key: ValueKey(group.id), group: group),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}
