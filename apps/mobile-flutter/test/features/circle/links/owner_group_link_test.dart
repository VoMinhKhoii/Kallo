import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/logic/group_flows.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_members_card.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

const code = '4hjt8rvn3c';
const path = '/api/v1/chat-groups/lunch/link';
const live = {
  'link': {'code': code, 'expiresAt': '2030-09-03T05:00:00Z'},
};
const none = {'link': null};

Future<void> show(
  WidgetTester tester,
  FakeApiClient api, {
  String role = 'owner',
  bool locked = false,
  Locale locale = const Locale('en'),
}) async {
  final router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder:
            (_, _) => Scaffold(
              body: SafeArea(
                child: SingleChildScrollView(
                  child: GroupMembersCard(
                    group: ChatGroupDetail(
                      id: 'lunch',
                      name: 'Lunch club',
                      kind: 'group',
                      myRole: role,
                      members: const [],
                    ),
                    selfId: 'me',
                    onAdd: () {},
                    onRemove: (_) async => false,
                    onRemoved: (_) {},
                  ),
                ),
              ),
            ),
      ),
      GoRoute(path: '/paywall', builder: (_, _) => const Text('Plans')),
    ],
  );
  addTearDown(router.dispose);
  await pumpCircleRouter(
    tester,
    router,
    api: api,
    locale: locale,
    size: const Size(320, 650),
    decodeAssets: true,
    overrides: [
      circleFriendsProvider.overrideWith((_) async => const []),
      if (locked)
        premiumLockProvider(
          PremiumFeature.unlimitedCircle,
        ).overrideWithValue(true),
    ],
  );
}

Future<void> tap(WidgetTester tester, Finder target) async {
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

Future<void> drain(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 5));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('a member sees no link and asks the server for none', (
    tester,
  ) async {
    final api = FakeApiClient((_) => throw StateError('unexpected request'));
    await show(tester, api, role: 'member');
    expect(find.text('Add members'), findsOneWidget);
    expect(find.text('Group link'), findsNothing);
    expect(api.requests, isEmpty);
  });

  testWidgets('the owner creates a link and copies the short address', (
    tester,
  ) async {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    String? copied;
    messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        copied = (call.arguments as Map)['text'] as String;
      }
      return null;
    });
    addTearDown(
      () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
    );
    Map<String, dynamic> state = none;
    final api = FakeApiClient((r) => r.method == 'POST' ? state = live : state);
    await show(tester, api);
    expect(api.requests, isEmpty);
    await tap(tester, find.text('Group link'));
    expect(
      find.text('Anyone with the link can join. It lasts 7 days.'),
      findsOneWidget,
    );
    await tap(tester, find.text('Create group link'));
    final created = api.requests.singleWhere((r) => r.method == 'POST');
    expect(created.path, path);
    expect(created.body, {'action': 'create'});

    final address = tester.getRect(find.textContaining('/i/$code'));
    final expiry = tester.getRect(find.textContaining('Expires Tue'));
    final share = tester.getRect(find.text('Share link'));
    final disable = tester.getRect(find.text('Disable invitation link'));
    expect(address.bottom, lessThanOrEqualTo(expiry.top + 12));
    expect(expiry.bottom, lessThan(share.top));
    expect(share.bottom, lessThan(disable.top));
    expect(find.textContaining('http'), findsNothing);

    await tap(tester, find.bySemanticsLabel('Copy'));
    expect(copied, matches(RegExp('^https?://.+/i/$code\$')));
    await drain(tester);
  });

  testWidgets('disabling asks first and sends the code on screen', (
    tester,
  ) async {
    Map<String, dynamic> state = live;
    final api = FakeApiClient((r) => r.method == 'POST' ? state = none : state);
    await show(tester, api);
    await tap(tester, find.text('Group link'));
    await tap(tester, find.text('Disable invitation link'));
    expect(find.text('Disable invitation link?'), findsOneWidget);
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);
    await tap(tester, find.text('Disable invitation link').last);
    expect(api.requests.where((r) => r.method == 'POST').single.body, {
      'action': 'disable',
      'code': code,
    });
    expect(find.text('Create group link'), findsOneWidget);
    await drain(tester);
  });

  testWidgets('removing someone refreshes the open link panel', (tester) async {
    Map<String, dynamic> state = live;
    final api = FakeApiClient((r) {
      if (r.method == 'DELETE') {
        state = none;
        return <String, dynamic>{'removed': true};
      }
      return state;
    });
    await show(tester, api);
    await tap(tester, find.text('Group link'));
    expect(find.textContaining('/i/$code'), findsOneWidget);
    final removed = removeGroupMemberFlow(
      tester.element(find.byType(GroupMembersCard)),
      groupId: 'lunch',
      member: const ChatGroupMember(
        userId: 'cedar',
        handle: 'cedar',
        role: 'member',
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Remove').last);
    await tester.pumpAndSettle();
    expect(await removed, isTrue);
    expect(find.textContaining('/i/$code'), findsNothing);
    expect(find.text('Create group link'), findsOneWidget);
  });

  testWidgets('a free owner reaches the plans instead of creating', (
    tester,
  ) async {
    final api = FakeApiClient((_) => none);
    await show(tester, api, locked: true);
    await tap(tester, find.text('Group link'));
    await tap(tester, find.text('Create group link'));
    expect(find.text('Plans'), findsOneWidget);
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);
  });

  testWidgets('a failed change says so and keeps the link', (tester) async {
    final api = FakeApiClient((r) {
      if (r.method == 'GET') return live;
      throw ApiError('SERVER_ERROR', 503, true, 'down');
    });
    await show(tester, api, locale: const Locale('vi'));
    await tap(tester, find.text('Liên kết nhóm'));
    await tap(tester, find.text('Tắt liên kết mời'));
    await tester.tap(find.text('Tắt liên kết mời').last);
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Không lưu được thay đổi.'), findsOneWidget);
    await drain(tester);
    expect(find.textContaining('/i/$code'), findsOneWidget);
  });
}
