import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/logic/group_permissions.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';

void main() {
  ChatGroupDetail detail(String myRole, List<String> otherRoles) =>
      ChatGroupDetail(
        id: 'g1',
        kind: 'group',
        name: 'Team',
        myRole: myRole,
        members: [
          ChatGroupMember(userId: 'me', handle: 'me', role: myRole),
          for (final (i, role) in otherRoles.indexed)
            ChatGroupMember(userId: 'u$i', handle: 'u$i', role: role),
        ],
      );

  test('a member may report and leave', () {
    expect(groupActionsFor(detail('member', ['owner'])), (
      report: true,
      leave: true,
      transfer: false,
    ));
  });

  test('an owner with members can only transfer and leave', () {
    expect(groupActionsFor(detail('owner', ['member'])), (
      report: false,
      leave: false,
      transfer: true,
    ));
  });

  test('an owner alone may leave but not report', () {
    expect(groupActionsFor(detail('owner', [])), (
      report: false,
      leave: true,
      transfer: false,
    ));
  });
}
