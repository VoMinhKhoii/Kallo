import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/create_group_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/friend_pick_row.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_add_page.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_person_row.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_rows_card.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_info_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/roster_status.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

CircleMember _friend(String id, String name) => CircleMember(
  friendshipId: 'f-$id',
  status: 'accepted',
  profile: CircleProfile(userId: id, handle: id, displayName: name),
);

final _minh = _friend('u-minh', 'Minh Anh');
final _sarah = _friend('u-sarah', 'Sarah K.');

ApiError _limit([String? memberId]) => ApiError(
  'CIRCLE_LIMIT_REACHED',
  409,
  false,
  'Sarah K. đã đạt giới hạn 2 nhóm của gói miễn phí.',
  null,
  memberId,
);

final _friendsState = StateProvider<AsyncValue<List<CircleMember>>>(
  (_) => AsyncData([_minh, _sarah]),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  Future<void> pump(
    WidgetTester tester,
    Widget child, {
    required List<Override> overrides,
  }) async {
    await tester.pumpWidget(
      EasyLocalization(
        supportedLocales: const [Locale('en')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => ProviderScope(
                overrides: overrides,
                child: MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: Scaffold(body: child),
                ),
              ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  FakeApiClient failingCreate(Object error) => FakeApiClient((request) {
    if (request.method == 'POST' && request.path == '/api/v1/chat-groups') {
      throw error;
    }
    return unexpectedRequest(request);
  });

  Future<FakeApiClient> createWith(WidgetTester tester, Object error) async {
    final api = failingCreate(error);
    await pump(
      tester,
      const CreateGroupSheet(),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        circleFriendsProvider.overrideWith((_) async => [_minh, _sarah]),
      ],
    );
    await tester.enterText(find.byType(EditableText).first, 'Sunday runners');
    await tapVisible(tester, find.text('Minh Anh'));
    await tapVisible(tester, find.text('Sarah K.'));
    await tapVisible(tester, find.widgetWithText(KalloButton, 'Create group'));
    return api;
  }

  KalloButton submit(WidgetTester tester) =>
      tester.widget(find.widgetWithText(KalloButton, 'Create group'));

  testWidgets('create names the friend at their limit and keeps the picks', (
    tester,
  ) async {
    final api = await createWith(tester, _limit('u-sarah'));

    expect(
      find.text(
        'Sarah K. has reached the group limit. Deselect them to continue.',
      ),
      findsOneWidget,
    );
    expect(find.text('2 selected'), findsOneWidget);
    expect(submit(tester).disabled, isTrue);
    expect(api.requests, hasLength(1));

    await tapVisible(tester, find.text('Sarah K.'));

    expect(find.textContaining('group limit'), findsNothing);
    expect(submit(tester).disabled, isFalse);
  });

  testWidgets('create falls back to the generic line without a member id', (
    tester,
  ) async {
    await createWith(tester, _limit());

    expect(
      find.text(
        'Someone you picked has reached their group limit. Change your selection to continue.',
      ),
      findsOneWidget,
    );
    expect(submit(tester).disabled, isTrue);
  });

  testWidgets('a transport failure keeps Create group ready to retry', (
    tester,
  ) async {
    await createWith(tester, Exception('offline'));

    expect(find.text("Couldn't create the group"), findsOneWidget);
    expect(submit(tester).disabled, isFalse);
  });

  testWidgets('a failed friends list is named and keeps the group name', (
    tester,
  ) async {
    await pump(
      tester,
      const CreateGroupSheet(),
      overrides: [
        circleFriendsProvider.overrideWith(
          (_) async => throw Exception('offline'),
        ),
      ],
    );
    await tester.enterText(find.byType(EditableText).first, 'Sunday runners');
    await tester.pump();

    expect(find.text('Couldn’t load friends.'), findsOneWidget);
    expect(find.text('Try again'), findsOneWidget);
    expect(find.text('No friends yet'), findsNothing);
    expect(submit(tester).disabled, isTrue);
    expect(find.text('Sunday runners'), findsOneWidget);
  });

  testWidgets(
    'a failed refresh holds submit and keeps the picks for recovery',
    (tester) async {
      await pump(
        tester,
        const CreateGroupSheet(),
        overrides: [
          circleFriendsProvider.overrideWith(
            (ref) => ref
                .watch(_friendsState)
                .when(
                  data: (value) => value,
                  error: Error.throwWithStackTrace,
                  loading: () => const <CircleMember>[],
                ),
          ),
        ],
      );
      await tester.enterText(find.byType(EditableText).first, 'Sunday runners');
      await tapVisible(tester, find.text('Minh Anh'));
      expect(submit(tester).disabled, isFalse);

      final container = ProviderScope.containerOf(
        tester.element(find.byType(CreateGroupSheet)),
      );
      container.read(_friendsState.notifier).state = AsyncError(
        Exception('offline'),
        StackTrace.current,
      );
      await tester.pumpAndSettle();

      expect(find.text('Couldn’t load friends.'), findsOneWidget);
      expect(submit(tester).disabled, isTrue);

      container.read(_friendsState.notifier).state = AsyncData([_minh, _sarah]);
      await tester.pumpAndSettle();

      expect(find.text('1 selected'), findsOneWidget);
      expect(submit(tester).disabled, isFalse);
    },
  );

  testWidgets('add keeps a friend at their limit picked and waits', (
    tester,
  ) async {
    final api = FakeApiClient((request) {
      if (request.method == 'POST' &&
          request.path == '/api/v1/chat-groups/g1/members') {
        throw _limit('u-sarah');
      }
      return unexpectedRequest(request);
    });
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1', initial: GroupSheetLevel.add),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        chatGroupDetailProvider('g1').overrideWith(
          (_) async => const ChatGroupDetail(
            id: 'g1',
            kind: 'group',
            name: 'Lunch club',
            myRole: 'owner',
            members: [
              ChatGroupMember(userId: 'owner', handle: 'me', role: 'owner'),
            ],
          ),
        ),
        circleFriendsProvider.overrideWith((_) async => [_minh, _sarah]),
      ],
    );
    await tapVisible(tester, find.text('Sarah K.'));
    await tapVisible(tester, find.text('Add (1)'));

    expect(
      find.text(
        'Sarah K. has reached the group limit. Deselect them to continue.',
      ),
      findsOneWidget,
    );
    expect(find.text('Add (1)'), findsOneWidget);
    await tapVisible(tester, find.text('Add (1)'));
    expect(api.requests, hasLength(1));

    await tapVisible(tester, find.text('Minh Anh'));
    expect(find.textContaining('group limit'), findsNothing);
    await tapVisible(tester, find.text('Add (2)'));
    expect(api.requests, hasLength(2));
  });

  void expectTouching(WidgetTester tester, Finder rows) {
    expect(rows, findsNWidgets(2));
    expect(
      tester.getTopLeft(rows.at(1)).dy,
      tester.getBottomLeft(rows.at(0)).dy,
    );
  }

  testWidgets('create lists friends with no hairline between them', (
    tester,
  ) async {
    await pump(
      tester,
      const CreateGroupSheet(),
      overrides: [
        circleFriendsProvider.overrideWith((_) async => [_minh, _sarah]),
      ],
    );

    expectTouching(tester, find.byType(FriendPickRow));
  });

  testWidgets('add lists friends with no hairline between them', (
    tester,
  ) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1', initial: GroupSheetLevel.add),
      overrides: [
        chatGroupDetailProvider('g1').overrideWith(
          (_) async => const ChatGroupDetail(
            id: 'g1',
            kind: 'group',
            name: 'Lunch club',
            myRole: 'owner',
            members: [
              ChatGroupMember(userId: 'owner', handle: 'me', role: 'owner'),
            ],
          ),
        ),
        circleFriendsProvider.overrideWith((_) async => [_minh, _sarah]),
      ],
    );

    final addPage = find.byType(GroupAddPage);
    expectTouching(
      tester,
      find.descendant(of: addPage, matching: find.byType(GroupPersonRow)),
    );
    final cards = tester.widgetList<GroupRowsCard>(find.byType(GroupRowsCard));
    final addCard = tester.widget<GroupRowsCard>(
      find.descendant(of: addPage, matching: find.byType(GroupRowsCard)),
    );
    expect(addCard.showDividers, isFalse);
    expect(cards, hasLength(2));
    expect(
      cards.where((card) => card != addCard).map((card) => card.showDividers),
      everyElement(isTrue),
    );
  });

  testWidgets('add centres a failed friends list in the whole body', (
    tester,
  ) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1', initial: GroupSheetLevel.add),
      overrides: [
        chatGroupDetailProvider('g1').overrideWith(
          (_) async => const ChatGroupDetail(
            id: 'g1',
            kind: 'group',
            name: 'Lunch club',
            myRole: 'owner',
            members: [
              ChatGroupMember(userId: 'owner', handle: 'me', role: 'owner'),
            ],
          ),
        ),
        circleFriendsProvider.overrideWith(
          (_) async => throw Exception('offline'),
        ),
      ],
    );

    expect(find.text('Couldn’t load friends.'), findsOneWidget);
    expect(find.text('Everyone in your circle is already here.'), findsNothing);
    final status = tester.getRect(find.byType(RosterStatus));
    final card = tester.getRect(find.byType(CircleErrorCard));
    expect(status.height, greaterThan(card.height + 40));
    expect(card.center.dy, moreOrLessEquals(status.center.dy, epsilon: 1));
  });
}
