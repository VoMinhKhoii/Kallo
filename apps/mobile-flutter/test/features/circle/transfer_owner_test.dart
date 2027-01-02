import 'dart:async';
import 'package:flutter/material.dart';
import 'package:kallo_mobile/features/circle/data/share_entry_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_info_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/states/group_info_error.dart';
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
    Set<String> blocked = const {},
    Completer<Map<String, dynamic>>? handoff,
  }) async {
    var departed = false;
    final api = FakeApiClient((r) {
      if (r.path == sharePath('post')) return shareJson(entryJson('post'));
      if (handoff != null) return handoff.future;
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
          for (final id in ['pine', 'fir'])
            ChatGroupMember.fromJson({
              'userId': id,
              'handle': id,
              'displayName': 'Cedar',
              'role': role != 'owner' && id == 'pine' ? 'owner' : 'member',
              'blockedByMe': blocked.contains(id),
            }),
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
  testWidgets(
    'a pending transfer cannot open a second picker and clears a cached post after success',
    (tester) async {
      final handoff = Completer<Map<String, dynamic>>();
      final state = await open(
        tester,
        handoff: handoff,
        failRefresh: () => handoff.isCompleted,
      );
      final post = sharedMealEntryProvider('post');
      holdProvider(state.container, post);
      await state.container.read(post.future);
      await tap(tester, 'Transfer and leave');
      await tap(tester, 'Cedar (@fir)');
      final action = find.text('Transfer and leave');
      await tester.tap(action.last);
      await tester.pump();
      await tester.pump(const Duration(seconds: 1));
      expect(state.api.requests.where((r) => r.method == 'POST'), hasLength(1));
      await tester.tap(action.first, warnIfMissed: false);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.text('Cedar (@fir)'), findsNothing);
      handoff.complete({'left': true});
      for (var frame = 0; frame < 25; frame++) {
        await tester.pump(const Duration(milliseconds: 20));
        expect(find.byType(GroupDetailError), findsNothing);
      }
      await tester.pumpAndSettle();
      expect(find.byType(GroupInfoSheet), findsNothing);
      expect(
        state.api.requests.where((r) => r.path == sharePath('post')),
        hasLength(2),
      );
    },
  );

  testWidgets('only members I have not blocked are offered', (tester) async {
    await open(tester, blocked: {'fir'});
    await tap(tester, 'Transfer and leave');
    expect(find.text('Cedar (@pine)'), findsOneWidget);
    expect(find.text('Cedar (@fir)'), findsNothing);
  });
  testWidgets(
    'no successor explains how to leave without offering a doomed exit',
    (tester) async {
      final state = await open(tester, blocked: {'pine', 'fir'});
      await tap(tester, 'Transfer and leave');
      expect(
        find.text(
          'Unblock someone to transfer ownership, or remove the remaining members before leaving.',
        ),
        findsOneWidget,
      );
      expect(find.text('Cedar (@fir)'), findsNothing);
      expect(state.api.requests, isEmpty);
    },
  );
  testWidgets('an interrupted transfer does not blame the selected member', (
    tester,
  ) async {
    final handoff = Completer<Map<String, dynamic>>();
    var offline = false;
    final state = await open(
      tester,
      handoff: handoff,
      failRefresh: () => offline,
    );
    await tap(tester, 'Transfer and leave');
    await tap(tester, 'Cedar (@pine)');
    await tester.tap(find.text('Transfer and leave').last);
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(state.api.requests.single.method, 'POST');
    offline = true;
    handoff.completeError(TimeoutException('network'));
    await tester.pumpAndSettle();
    expect(find.text('Couldn’t confirm the transfer.'), findsOneWidget);
    expect(find.text('Transfer and leave'), findsOneWidget);
    expect(state.container.read(circleSelectedViewProvider), 'lunch');
    expect(find.byType(GroupInfoSheet), findsOneWidget);
  });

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
    expect(find.text('Delete group'), findsOneWidget);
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
  testWidgets('a sole owner can only delete the group', (tester) async {
    await open(tester, alone: true);
    expect(find.text('Transfer and leave'), findsNothing);
    expect(find.text('Leave group'), findsNothing);
    expect(find.text('Delete group'), findsOneWidget);
    expect(find.text('1 member'), findsOneWidget);
  });
  testWidgets('never offers a transfer in a direct chat', (tester) async {
    await open(tester, kind: 'direct');
    expect(find.text('Transfer and leave'), findsNothing);
  });
}
