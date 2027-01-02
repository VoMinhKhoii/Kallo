import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_members_card.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/models/social/circle.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  const maple = ChatGroupMember(
    userId: 'maple',
    handle: 'maple',
    displayName: 'Maple',
    role: 'owner',
  );
  const cedar = ChatGroupMember(
    userId: 'cedar',
    handle: 'cedar',
    displayName: 'Cedar',
    role: 'member',
  );

  Future<void> show(WidgetTester tester, {required String as}) =>
      pumpCircleScreen(
        tester,
        Scaffold(
          body: GroupMembersCard(
            group: ChatGroupDetail(
              id: 'lunch',
              kind: 'group',
              name: 'Lunch club',
              myRole: as == 'maple' ? 'owner' : 'member',
              members: const [maple, cedar],
            ),
            selfId: as,
            onAdd: () {},
            onRemove: (_) async => false,
            onRemoved: (_) {},
          ),
        ),
        decodeAssets: true,
        size: const Size(390, 700),
        overrides: [
          circleFriendsProvider.overrideWith((_) async => <CircleMember>[]),
        ],
      );

  testWidgets('roles share one right edge and the button sits before them', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await show(tester, as: 'cedar');
    final owner = tester.getRect(find.text('Owner'));
    final you = tester.getRect(find.text('You'));
    final add = tester.getRect(find.text('Add friend'));
    expect(owner.right, moreOrLessEquals(you.right));
    expect(add.right, lessThan(owner.left));
    expect(
      find.semantics.byLabel('Maple, Owner'),
      isSemantics(label: 'Maple, Owner'),
    );
    handle.dispose();
  });

  testWidgets('swiping a member slides the whole row, button included', (
    tester,
  ) async {
    await show(tester, as: 'maple');
    final name = find.text('Cedar');
    final add = find.text('Add friend');
    final before = tester.getTopLeft(add).dx;
    final drag = await tester.startGesture(tester.getCenter(name));
    for (var i = 0; i < 8; i++) {
      await drag.moveBy(const Offset(-20, 0));
      await tester.pump();
    }
    final shift = before - tester.getTopLeft(add).dx;
    expect(shift, greaterThan(100));
    final remove = tester.getRect(find.text('Remove'));
    expect(remove.left, greaterThan(tester.getRect(add).right));
    await drag.up();
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(add).dx, moreOrLessEquals(before));
  });
}
