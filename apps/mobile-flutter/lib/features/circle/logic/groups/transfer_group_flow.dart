import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/avatar/profile_avatar.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../widgets/groups/info/group_person_row.dart';
import '../../widgets/groups/info/group_rows_card.dart';
import '../moderation_flows.dart';

String _ownerLabel(ChatGroupMember member) {
  final name = member.displayName?.trim() ?? '';
  if (name.isNotEmpty && member.handle.isNotEmpty) {
    return '$name (@${member.handle})';
  }
  return member.label.isEmpty
      ? tr('groups.feed.transferUnknown')
      : member.label;
}

Future<ChatGroupMember?> _pickGroupOwner(
  BuildContext context,
  Iterable<ChatGroupMember> candidates,
) => showNhamSheet<ChatGroupMember>(
  context,
  builder:
      (sheet) => KalloSheetSurface(
        scrollable: true,
        color: kPage,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            KalloSheetHeader(title: tr('groups.feed.transferOwner')),
            Padding(
              padding: EdgeInsets.fromLTRB(
                KalloSpacing.sp4,
                KalloSpacing.sp2,
                KalloSpacing.sp4,
                KalloSpacing.sp6 + MediaQuery.paddingOf(sheet).bottom,
              ),
              child:
                  candidates.isEmpty
                      ? Text(tr('groups.feed.transferNone'), style: dashMeta())
                      : GroupRowsCard(
                        label: tr('groups.feed.transferChoose'),
                        showDividers: true,
                        rows: [
                          for (final member in candidates)
                            GroupPersonRow(
                              leading: ProfileAvatarDisc(
                                profile: member,
                                size: GroupPersonRow.face,
                              ),
                              label: _ownerLabel(member),
                              onTap: () {
                                if (ModalRoute.isCurrentOf(sheet) == true) {
                                  Navigator.pop(sheet, member);
                                }
                              },
                            ),
                        ],
                      ),
            ),
          ],
        ),
      ),
);

Future<bool> transferGroupFlow(
  BuildContext context,
  WidgetRef ref,
  ChatGroupDetail group, {
  required bool closeSheet,
}) async {
  final route = ModalRoute.of(context);
  if (route?.isCurrent != true) return false;
  final viewer = ref.read(signedInUserIdProvider);
  final candidates = group.members.where(
    (m) => m.role == 'member' && !m.blockedByMe,
  );
  final successor = await _pickGroupOwner(context, candidates);
  if (!context.mounted ||
      route?.isCurrent != true ||
      successor == null ||
      ref.read(signedInUserIdProvider) != viewer) {
    return false;
  }
  final left = await leaveGroupFlow(
    context,
    ref,
    group.id,
    successor: (id: successor.userId, name: _ownerLabel(successor)),
  );
  if (closeSheet && left && route?.isCurrent == true) route?.navigator?.pop();
  return left;
}
