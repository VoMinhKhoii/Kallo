import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/social/chat_group.dart';
import '../../../services/billing/feature_lock.dart';
import '../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../data/chat_group_providers.dart';
import 'groups/group_picks.dart';
import '../screens/circle_manage_screen.dart';
import '../widgets/groups/info/group_info_sheet.dart';

/// Opens the group sheet for [groupId], at [initial].
Future<void> showGroupInfoSheet(
  BuildContext context,
  String groupId, {
  GroupSheetLevel initial = GroupSheetLevel.info,
  String initialName = '',
}) => showNhamSheet<void>(
  context,
  builder:
      (_) => GroupInfoSheet(
        groupId: groupId,
        initial: initial,
        initialName: initialName,
      ),
);

/// "All" has no group sheet; its second tap opens the circle manager —
/// friends, groups, blocked people — the page Settings also pushes.
Future<void> openCircleManager(BuildContext context) => Navigator.of(
  context,
).push(
  MaterialPageRoute<void>(
    builder: (_) => CircleManageScreen(parentTitle: tr('groups.page.title')),
  ),
);

/// Renames [groupId]; a failure is a toast. Returns whether it landed.
Future<bool> renameGroupFlow(
  BuildContext context, {
  required String groupId,
  required String name,
}) => _mutate(
  context,
  () => renameChatGroup(
    ProviderScope.containerOf(context, listen: false),
    groupId: groupId,
    name: name,
  ),
  failed: 'groups.info.renameError',
);

/// Adds [userIds] to [groupId] and says so; a failure is a toast.
Future<bool> addMembersFlow(
  BuildContext context, {
  required String groupId,
  required List<String> userIds,
  required ValueChanged<PickRejection> onRejected,
}) async {
  try {
    await addGroupMembers(
      ProviderScope.containerOf(context, listen: false),
      groupId: groupId,
      memberUserIds: userIds,
    );
  } catch (error) {
    if (context.mounted && !handledFeatureLock(context, error)) {
      onRejected(rejectionFor(error, userIds));
    }
    return false;
  }
  if (context.mounted) showTopToast(context, tr('groups.info.added'));
  return true;
}

Future<bool> _mutate(
  BuildContext context,
  Future<void> Function() action, {
  String? done,
  required String failed,
}) async {
  try {
    await action();
  } catch (_) {
    if (context.mounted) {
      showTopToast(context, tr(failed), variant: TopToastVariant.error);
    }
    return false;
  }
  if (done != null && context.mounted) showTopToast(context, tr(done));
  return true;
}

/// Confirms, then removes [member] from [groupId].
///
/// "Xoá {name}?" — "Xoá" against "Giữ lại": the member goes, or stays. Both
/// options are verbs, so this does not share `moderation_flows`' "Cancel".
Future<bool> removeGroupMemberFlow(
  BuildContext context, {
  required String groupId,
  required ChatGroupMember member,
}) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final confirmed = await showKalloConfirm(
    context,
    title: tr('groups.info.removeTitle', namedArgs: {'name': member.label}),
    description: tr('groups.info.removeDescription'),
    confirmLabel: tr('common.actions.remove'),
    cancelLabel: tr('common.actions.keep'),
    destructive: true,
  );
  if (!confirmed || !context.mounted) return false;
  try {
    await removeGroupMember(container, groupId: groupId, userId: member.userId);
    return true;
  } catch (_) {
    if (context.mounted) {
      showTopToast(
        context,
        tr('groups.info.removeError'),
        variant: TopToastVariant.error,
      );
    }
    return false;
  }
}
