import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_info_sheet.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/shared/widgets/sheet/kallo_sheet.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  Future<({FakeApiClient api, ProviderContainer container})> open(
    WidgetTester tester, {
    String role = 'owner',
    String kind = 'group',
    bool reject = false,
    Locale locale = const Locale('en'),
    bool alone = false,
    bool Function()? failRefresh,
  }) async {
    var departed = false;
    final api = FakeApiClient((r) {
      if (reject) departed = true;
      if (reject) throw ApiError('NOT_FOUND', 404, false, 'stale member');
      return {'left': true};
    });
    final group = ChatGroupDetail(
      id: 'lunch',
      kind: kind,
      name: 'Lunch club',
      myRole: role,
      members: [
        ChatGroupMember(
          userId: 'me',
          handle: 'maple',
          displayName: 'Maple',
          role: role,
        ),
        if (!alone)
          ChatGroupMember(
            userId: 'pine',
            handle: 'pine',
            displayName: 'Cedar',
            role: role == 'owner' ? 'member' : 'owner',
          ),
        if (!alone)
          const ChatGroupMember(
            userId: 'fir',
            handle: 'fir',
            displayName: 'Cedar',
            role: 'member',
          ),
      ],
    );
    final router = GoRouter(
      initialLocation: '/circle',
      routes: [
        GoRoute(
          path: '/circle',
          builder:
              (context, _) => Scaffold(
                body: Center(
                  child: TextButton(
                    onPressed:
                        () => showNhamSheet<void>(
                          context,
                          builder:
                              (_) => const GroupInfoSheet(groupId: 'lunch'),
                        ),
                    child: const Text('Open'),
                  ),
                ),
              ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      locale: locale,
      decodeAssets: true,
      size: const Size(345, 710),
      overrides: [
        circleSelectedViewProvider.overrideWith((_) => 'lunch'),
        chatGroupDetailProvider('lunch').overrideWith((_) async {
          if (failRefresh?.call() == true) {
            throw ApiError('FAILED', 503, true, 'unavailable');
          }
          return departed
              ? ChatGroupDetail(
                id: group.id,
                kind: kind,
                myRole: role,
                name: group.name,
                members: [group.members.first],
              )
              : group;
        }),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    final container = ProviderScope.containerOf(
      tester.element(find.byType(GroupInfoSheet)),
      listen: false,
    );
    return (api: api, container: container);
  }

  Future<void> tap(WidgetTester tester, String label) async {
    final target = find.text(label).last;
    await tester.ensureVisible(target);
    await tester.pumpAndSettle();
    await tester.tap(target);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'a transfer stops if the member list disappears with the picker open',
    (tester) async {
      var fail = false;
      final state = await open(tester, failRefresh: () => fail);
      await tap(tester, 'Transfer and leave');
      fail = true;
      state.container.invalidate(chatGroupDetailProvider('lunch'));
      await tester.pumpAndSettle();
      await tap(tester, 'Cedar (@pine)');
      expect(find.text('Make Cedar (@pine) the new owner?'), findsNothing);
      expect(state.api.requests, isEmpty);
      expect(state.container.read(circleSelectedViewProvider), 'lunch');
    },
  );

  testWidgets(
    'only a confirmed successor leaves the group open and clears the selection',
    (tester) async {
      final state = await open(tester);
      expect(find.text('Leave group'), findsNothing);
      await tap(tester, 'Transfer and leave');
      expect(find.text('Maple (@maple)'), findsNothing);
      expect(find.text('Cedar (@fir)'), findsOneWidget);
      await tap(tester, 'Cedar (@pine)');
      expect(find.text('Make Cedar (@pine) the new owner?'), findsOneWidget);
      await tap(tester, 'Cancel');
      expect(state.api.requests, isEmpty);
      expect(state.container.read(circleSelectedViewProvider), 'lunch');
      await tap(tester, 'Transfer and leave');
      await tap(tester, 'Cedar (@fir)');
      await tap(tester, 'Transfer and leave');
      final call = state.api.requests.single;
      expect(call.path, '/api/v1/chat-groups/lunch/leave');
      expect(call.method, 'POST');
      expect(call.body, {'newOwnerUserId': 'fir'});
      expect(state.container.read(circleSelectedViewProvider), isNull);
      expect(find.byType(GroupInfoSheet), findsNothing);
    },
  );
  testWidgets('a declined transfer keeps the sheet and selection', (
    tester,
  ) async {
    final state = await open(tester, reject: true);
    await tap(tester, 'Transfer and leave');
    await tap(tester, 'Cedar (@pine)');
    await tap(tester, 'Transfer and leave');
    expect(state.api.requests.single.method, 'POST');
    expect(state.container.read(circleSelectedViewProvider), 'lunch');
    expect(find.byType(GroupInfoSheet), findsOneWidget);
    expect(find.text('Transfer and leave'), findsNothing);
    expect(find.text('Leave group'), findsOneWidget);
  });
  testWidgets('ordinary members still leave without a successor', (
    tester,
  ) async {
    final state = await open(tester, role: 'member');
    expect(find.text('Transfer and leave'), findsNothing);
    await tap(tester, 'Leave group');
    await tap(tester, 'Leave group');
    expect(state.api.requests.single.method, 'DELETE');
  });
  testWidgets('a sole owner still sees ordinary leave', (tester) async {
    await open(tester, alone: true);
    expect(find.text('Transfer and leave'), findsNothing);
    expect(find.text('Leave group'), findsOneWidget);
  });
  testWidgets('never offers a transfer in a direct chat', (tester) async {
    await open(tester, kind: 'direct');
    expect(find.text('Transfer and leave'), findsNothing);
  });
}
