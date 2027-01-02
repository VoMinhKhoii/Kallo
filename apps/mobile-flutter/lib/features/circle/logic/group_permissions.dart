import '../../../models/social/chat_group.dart';

/// Which of a group's `⋯` actions the viewer may take — the server's own
/// rules, so the menu never offers something guaranteed to fail:
///
/// - **Report** resolves a group to its creator (`report-targets.ts`) and a
///   self-report is rejected (`reports.ts`), so the owner cannot report it.
({bool report, bool leave, bool transfer, bool disband}) groupActionsFor(
  ChatGroupDetail detail,
) {
  final owner = detail.myRole == 'owner';
  // Role-based rather than a count, so it holds whether or not the viewer's
  // own row is in [ChatGroupDetail.members]: a group has one owner.
  final othersRemain = detail.members.any((m) => m.role != 'owner');
  return (
    report: !owner,
    leave: !owner,
    transfer: owner && othersRemain && detail.kind == 'group',
    disband: owner && !othersRemain && detail.kind == 'group',
  );
}
