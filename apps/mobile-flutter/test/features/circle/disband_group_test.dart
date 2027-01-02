import 'package:flutter/material.dart';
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
    Object? refusal,
    VoidCallback? onDetail,
    Locale locale = const Locale('en'),
    bool alone = false,
  }) async {
    var deleted = false;
    final api = FakeApiClient((r) {
      if (refusal != null) throw refusal;
      if (reject) throw ApiError('NOT_FOUND', 404, false, 'stale member');
      deleted = true;
      return {'deleted': true};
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
        chatGroupDetailProvider('lunch').overrideWith((ref) async {
          ref.keepAlive();
          onDetail?.call();
          if (deleted) throw ApiError('NOT_FOUND', 404, false, 'gone');
          return group;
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
    'deleting a group names it, permits cancelling and clears only the active group on success',
    (tester) async {
      final state = await open(tester);
      await tap(tester, 'Delete group');
      expect(find.text('Delete “Lunch club” for everyone?'), findsOneWidget);
      await tap(tester, 'Cancel');
      expect(state.api.requests, isEmpty);
      expect(state.container.read(circleSelectedViewProvider), 'lunch');
      await tap(tester, 'Delete group');
      await tap(tester, 'Delete for everyone');
      final request = state.api.requests.single;
      expect(request.method, 'DELETE');
      expect(request.path, '/api/v1/chat-groups/lunch');
      expect(state.container.read(circleSelectedViewProvider), isNull);
      expect(find.byType(GroupInfoSheet), findsNothing);
    },
  );
  testWidgets('does not refetch a deleted group during sheet dismissal', (
    tester,
  ) async {
    var reads = 0;
    final state = await open(tester, onDetail: () => reads++);
    await tap(tester, 'Delete group');
    await tester.tap(find.text('Delete for everyone'));
    for (var frame = 0; frame < 25; frame++) {
      await tester.pump(const Duration(milliseconds: 20));
      expect(find.byType(GroupDetailError), findsNothing);
    }
    await tester.pumpAndSettle();
    expect(find.byType(GroupInfoSheet), findsNothing);
    expect(reads, 1);
    expect(state.container.exists(chatGroupDetailProvider('lunch')), isFalse);
  });
  testWidgets('a refused deletion preserves the group and allows retry', (
    tester,
  ) async {
    var reads = 0;
    final state = await open(tester, reject: true, onDetail: () => reads++);
    await tap(tester, 'Delete group');
    await tap(tester, 'Delete for everyone');
    expect(state.api.requests.single.method, 'DELETE');
    expect(reads, 2);
    expect(state.container.read(circleSelectedViewProvider), 'lunch');
    expect(find.text('Delete group'), findsOneWidget);
  });
  for (final (gone, error) in [
    (false, Exception('offline')),
    (true, ApiError('NOT_FOUND', 404, false, 'gone')),
  ]) {
    testWidgets(
      'after a refused deletion the page ${gone ? 'leaves with the group' : 'stays when offline'}',
      (tester) async {
        var reads = 0;
        await open(
          tester,
          refusal: error,
          onDetail: () {
            if (reads++ > 0) throw error;
          },
        );
        await tap(tester, 'Delete group');
        await tap(tester, 'Delete for everyone');
        expect(reads, gone ? 2 : 1);
        expect(
          find.byType(GroupDetailError),
          gone ? findsOneWidget : findsNothing,
        );
        expect(find.text('Delete group'), gone ? findsNothing : findsOneWidget);
      },
    );
  }
  testWidgets('deleting a different group leaves the selected one alone', (
    tester,
  ) async {
    final state = await open(tester);
    state.container.read(circleSelectedViewProvider.notifier).state = 'running';
    await tap(tester, 'Delete group');
    await tap(tester, 'Delete for everyone');
    expect(state.container.read(circleSelectedViewProvider), 'running');
  });
  testWidgets('ordinary members can only leave', (tester) async {
    await open(tester, role: 'member');
    expect(find.text('Leave group'), findsOneWidget);
    expect(find.text('Delete group'), findsNothing);
  });
  testWidgets('never offers deletion in a direct chat', (tester) async {
    await open(tester, kind: 'direct');
    expect(find.text('Delete group'), findsNothing);
  });
}
