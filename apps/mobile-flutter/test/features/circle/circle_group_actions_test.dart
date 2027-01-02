import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_alert_surface.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/sheet/kallo_sheet.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';
import 'package:kallo_mobile/features/circle/data/links/invites.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/create_group_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/friend_pick_row.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/add_friend_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/manage/more_button.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_add_page.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_info_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/thread_feed.dart';
import 'package:kallo_mobile/features/circle/widgets/switcher/view_switcher.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/models/social/circle.dart';

import 'circle_feed_test_support.dart';
import '../../l10n_test_loader.dart';
import '../../app_fonts.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

final _groupsRefreshProvider =
    StateProvider<AsyncValue<List<ChatGroupIdentity>>>(
      (_) => AsyncData([ChatGroupIdentity.fromJson(_groupJson())]),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
  }

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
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

  testWidgets('a failed groups load keeps All and retries once', (
    tester,
  ) async {
    var calls = 0;
    final gate = Completer<void>();
    final api = FakeApiClient((request) async {
      if (request.path.startsWith('/api/v1/chat-groups?')) {
        calls++;
        if (calls == 1) {
          throw ApiError('NOPE', 400, false, 'failed');
        }
        await gate.future;
        return {
          'groups': [_groupJson()],
        };
      }
      return unexpectedRequest(request);
    });
    await pump(
      tester,
      const ViewSwitcher(),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
        friendsReadMarkerProvider.overrideWith(
          (_) async => FriendsReadMarker(DateTime.utc(2026)),
        ),
      ],
    );

    expect(find.text('All'), findsOneWidget);
    expect(find.text('Retry'), findsNothing);
    expect(find.textContaining('Couldn’t load groups.'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    await tester.pump();
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(find.text('All'), findsOneWidget);
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    expect(calls, 2);

    gate.complete();
    await tester.pumpAndSettle();

    expect(calls, 2);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.text('Weekend hikers'), findsOneWidget);
  });

  testWidgets(
    'a group missing from the list stays selected for its feed to judge',
    (tester) async {
      await pump(
        tester,
        const ViewSwitcher(),
        overrides: [
          circleSelectedViewProvider.overrideWith((_) => 'g1'),
          chatGroupsProvider.overrideWith((ref) {
            final groups = ref.watch(_groupsRefreshProvider);
            return groups.when(
              data: (value) => value,
              error: Error.throwWithStackTrace,
              loading: () => const <ChatGroupIdentity>[],
            );
          }),
          circleFeedProvider.overrideWith((_) => Stream.value(const [])),
          friendsReadMarkerProvider.overrideWith(
            (_) async => FriendsReadMarker(DateTime.utc(2026)),
          ),
        ],
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(ViewSwitcher)),
      );

      container.read(_groupsRefreshProvider.notifier).state = const AsyncData(
        [],
      );
      await tester.pumpAndSettle();

      expect(container.read(circleSelectedViewProvider), 'g1');
    },
  );

  testWidgets('group refresh error preserves the selected group', (
    tester,
  ) async {
    await pump(
      tester,
      const ViewSwitcher(),
      overrides: [
        circleSelectedViewProvider.overrideWith((_) => 'g1'),
        chatGroupsProvider.overrideWith((ref) {
          final groups = ref.watch(_groupsRefreshProvider);
          return groups.when(
            data: (value) => value,
            error: Error.throwWithStackTrace,
            loading: () => const <ChatGroupIdentity>[],
          );
        }),
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
        friendsReadMarkerProvider.overrideWith(
          (_) async => FriendsReadMarker(DateTime.utc(2026)),
        ),
      ],
    );
    final container = ProviderScope.containerOf(
      tester.element(find.byType(ViewSwitcher)),
    );

    container.read(_groupsRefreshProvider.notifier).state = AsyncError(
      StateError('refresh failed'),
      StackTrace.current,
    );
    await tester.pumpAndSettle();

    expect(container.read(circleSelectedViewProvider), 'g1');
  });

  Future<void> openInvite(WidgetTester tester, FakeApiClient api) async {
    tester.view
      ..physicalSize = const Size(390, 844)
      ..devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await pump(
      tester,
      Builder(
        builder:
            (context) => TextButton(
              onPressed: () => showAddFriendSheet(context),
              child: const Text('Open'),
            ),
      ),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        myCircleProfileProvider.overrideWith(
          (_) async => const CircleProfile(userId: 'me', handle: 'linh'),
        ),
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
        friendLinkProvider.overrideWith(
          (_) async => InviteLink.fromJson(const {
            'code': '7kq2mxp9wb',
            'expiresAt': '2030-09-03T05:00:00Z',
          }),
        ),
      ],
    );
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
  }

  testWidgets('invite link anchors system sharing to its button', (
    tester,
  ) async {
    MethodCall? sent;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('dev.fluttercommunity.plus/share'),
          (call) async {
            sent = call;
            return '';
          },
        );
    await openInvite(tester, FakeApiClient(unexpectedRequest));
    final button = find.widgetWithText(KalloButton, 'Share link');
    final rect = tester.getRect(button);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(
      sent?.arguments,
      containsPair('text', startsWith('Add me on Kallo\n')),
    );
    expect(sent?.arguments, containsPair('text', endsWith('/i/7kq2mxp9wb')));
    expect(sent?.arguments, containsPair('originX', rect.left));
    expect(sent?.arguments, containsPair('originY', rect.top));
    expect(sent?.arguments, containsPair('originWidth', rect.width));
    expect(sent?.arguments, containsPair('originHeight', rect.height));
  });

  testWidgets('invite removal can be cancelled and requires confirmation', (
    tester,
  ) async {
    final api = FakeApiClient((_) => <String, dynamic>{});
    await openInvite(tester, api);
    for (final choice in ['Cancel', 'Remove']) {
      await tapVisible(tester, find.byType(MoreButton));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Remove from circle'));
      await tester.pumpAndSettle();
      expect(find.text('Remove Mai?'), findsOneWidget);
      expect(api.requests, isEmpty);
      await tester.tap(find.text(choice));
      await tester.pumpAndSettle();
    }
    expect(api.requests.single.method, 'DELETE');
    expect(api.requests.single.body, {'targetUserId': 'u2'});
  });

  testWidgets('create group gates submit and updates selected count', (
    tester,
  ) async {
    await pump(
      tester,
      const CreateGroupSheet(),
      overrides: [
        circleFriendsProvider.overrideWith(
          (_) async => [
            _friend(),
            const CircleMember(
              friendshipId: 'f2',
              status: 'accepted',
              profile: CircleProfile(userId: 'u3', handle: 'lan'),
            ),
          ],
        ),
      ],
    );
    KalloButton submit() => tester.widget(find.byType(KalloButton));

    expect(submit().disabled, isTrue);
    await tester.enterText(find.byType(EditableText).first, 'Dinner crew');
    await tester.pump();
    expect(submit().disabled, isTrue);
    expect(find.text('0 selected'), findsOneWidget);
    await tapVisible(tester, find.text('Mai'));
    await tester.pump();

    expect(find.text('1 selected'), findsOneWidget);
    final rows = find.byType(FriendPickRow);
    expect(tester.getBottomLeft(rows.first), tester.getTopLeft(rows.last));
    expect(submit().disabled, isFalse);
    await tester.enterText(find.byType(EditableText).last, 'xyz');
    await tester.pumpAndSettle();
    expect(find.text('No matches'), findsOneWidget);
    expect(find.text('1 selected'), findsOneWidget);
    await tester.enterText(find.byType(EditableText).last, '');
    await tapVisible(tester, find.text('Mai'));
    await tester.pumpAndSettle();
    expect(submit().disabled, isTrue);
  });

  testWidgets('create group selects the returned group id', (tester) async {
    final api = FakeApiClient((request) {
      if (request.method == 'POST' && request.path == '/api/v1/chat-groups') {
        return {
          'group': {'id': 'new-group'},
        };
      }
      return unexpectedRequest(request);
    });
    await pump(
      tester,
      const CreateGroupSheet(),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
      ],
    );
    final container = ProviderScope.containerOf(
      tester.element(find.byType(CreateGroupSheet)),
    );
    await tester.enterText(find.byType(EditableText).first, 'Dinner crew');
    await tapVisible(tester, find.text('Mai'));
    await tester.pump();
    await tapVisible(tester, find.widgetWithText(KalloButton, 'Create group'));
    await tester.pumpAndSettle();

    expect(container.read(circleSelectedViewProvider), 'new-group');
    expect(api.requests.single.body, {
      'name': 'Dinner crew',
      'memberUserIds': ['u2'],
    });
  });

  testWidgets('a 402 on create opens the paywall, not an error toast', (
    tester,
  ) async {
    // The plan had not loaded when the form opened, so nothing gated it up
    // front: the server's feature lock is what sends the user to the paywall.
    final api = FakeApiClient((request) {
      if (request.method == 'POST' && request.path == '/api/v1/chat-groups') {
        throw ApiError('feature_locked', 402, false, 'Premium');
      }
      return unexpectedRequest(request);
    });
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, __) => const Scaffold(body: CreateGroupSheet()),
        ),
        GoRoute(path: '/paywall', builder: (_, __) => const Text('PAYWALL')),
      ],
    );
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      overrides: [
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
      ],
    );
    await tester.enterText(find.byType(EditableText).first, 'Dinner crew');
    await tapVisible(tester, find.text('Mai'));
    await tester.pump();
    await tapVisible(tester, find.widgetWithText(KalloButton, 'Create group'));
    await tester.pumpAndSettle();

    expect(find.text('PAYWALL'), findsOneWidget);
    expect(find.text(tr('groups.createGroup.createError')), findsNothing);
  });

  testWidgets('rename affordance is visible only to the owner', (tester) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    expect(find.text('Rename group'), findsOneWidget);
  });

  testWidgets('rename is a second level whose Save capsule PATCHes', (
    tester,
  ) async {
    final api = FakeApiClient((request) => <String, dynamic>{});
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    await tester.tap(find.text('Rename group'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(CupertinoTextField), 'Trail crew');
    await tester.pump();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();

    expect(api.requests.single.method, 'PATCH');
    expect(api.requests.single.path, '/api/v1/chat-groups/g1');
    expect(api.requests.single.body, {'name': 'Trail crew'});
    // Back on the first level once the rename lands.
    expect(find.text('Rename group'), findsOneWidget);
  });

  testWidgets('rename affordance is hidden from a member', (tester) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'member')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    expect(find.text('Rename group'), findsNothing);
  });

  testWidgets('swiping a member away confirms, then sends DELETE', (
    tester,
  ) async {
    final api = FakeApiClient((request) => <String, dynamic>{});
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    // Removal is a trailing swipe on the row, not an X beside every name.
    await tester.ensureVisible(find.text('Mai'));
    await tester.pumpAndSettle();
    await tester.drag(find.text('Mai'), const Offset(-500, 0));
    await tester.pumpAndSettle();
    // Both options are verbs now (2026-09-03): "Remove" against "Keep", on a
    // native alert surface. Scoped to the dialog so this can only pass by
    // tapping what the user taps.
    await tester.tap(
      find.descendant(
        of: find.byKey(kKalloConfirmSurface),
        matching: find.text('Remove'),
      ),
    );
    await tester.pumpAndSettle();

    expect(api.requests.single.method, 'DELETE');
    expect(api.requests.single.path, '/api/v1/chat-groups/g1/members/u2');
    expect(find.text('Mai'), findsNothing);
  });

  testWidgets('re-adding a removed member brings them back at once', (
    tester,
  ) async {
    final api = FakeApiClient((request) => <String, dynamic>{});
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        // The refetch still lists Mai (as a slow server would), so only the
        // sheet's own removal mask hides her.
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
      ],
    );
    await tester.ensureVisible(find.text('Mai'));
    await tester.pumpAndSettle();
    await tester.drag(find.text('Mai'), const Offset(-500, 0));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byKey(kKalloConfirmSurface),
        matching: find.text('Remove'),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Mai'), findsNothing);

    await tester.ensureVisible(find.text('Add members'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Add members'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Mai'));
    await tester.pump();
    await tester.tap(find.text('Add (1)'));
    await tester.pumpAndSettle();

    expect(find.text('Mai'), findsOneWidget);
  });

  testWidgets('"Add members" can be activated from VoiceOver', (tester) async {
    final semantics = tester.ensureSemantics();
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
      ],
    );
    tester.semantics.tap(find.semantics.byLabel('Add members'));
    await tester.pumpAndSettle();
    expect(find.byType(GroupAddPage), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('the sheet keeps one height through every level swap', (
    tester,
  ) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => [_friend()]),
      ],
    );
    final surface = find.byType(KalloSheetSurface);
    final rest = tester.getSize(surface).height;
    Future<void> expectSteady() async {
      // Frame by frame through the whole slide: SheetPageSwap snapped to the
      // taller page and settled after, which read as a jump each way.
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        expect(tester.getSize(surface).height, rest);
      }
    }

    await tester.tap(find.text('Add members'));
    await expectSteady();
    await tester.tap(find.bySemanticsLabel('Back').first);
    await expectSteady();
    await tester.tap(find.text('Rename group'));
    await expectSteady();
    await tester.tap(find.bySemanticsLabel('Back').first);
    await expectSteady();
  });

  for (final level in [GroupSheetLevel.add, GroupSheetLevel.rename]) {
    testWidgets('opened straight on ${level.name}, Back is a pure slide', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await pump(
        tester,
        GroupInfoSheet(groupId: 'g1', initial: level, initialName: 'Hikers'),
        overrides: [
          chatGroupDetailProvider(
            'g1',
          ).overrideWith((_) async => _detail(role: 'owner')),
          circleFriendsProvider.overrideWith((_) async => [_friend()]),
        ],
      );
      // The info page laid out beneath the level is not read out: its row
      // for the OTHER second level is nowhere in the semantics.
      final other =
          level == GroupSheetLevel.add ? 'Rename group' : 'Add members';
      expect(find.bySemanticsLabel(other), findsNothing);
      final surface = find.byType(KalloSheetSurface);
      final rest = tester.getSize(surface).height;
      await tester.tap(find.bySemanticsLabel('Back').first);
      for (var i = 0; i < 30; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        expect(tester.getSize(surface).height, rest);
      }
      await tester.pumpAndSettle();
      expect(find.text('Add members'), findsOneWidget);
      semantics.dispose();
    });
  }

  testWidgets('Back from rename never reopens the keyboard', (tester) async {
    // `SheetPageSwap` rebuilds the departing page from scratch for its
    // slide out; that copy must not re-run the rename field's autofocus.
    await pump(
      tester,
      const GroupInfoSheet(
        groupId: 'g1',
        initial: GroupSheetLevel.rename,
        initialName: 'Hikers',
      ),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    // The field focuses once the page has slid in.
    await tester.pump(const Duration(milliseconds: 300));
    expect(tester.testTextInput.isVisible, isTrue);
    await tester.tap(find.bySemanticsLabel('Back').first);
    tester.testTextInput.log.clear();
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 16));
    }
    await tester.pumpAndSettle();
    expect(
      tester.testTextInput.log.map((call) => call.method),
      isNot(contains('TextInput.show')),
    );
    expect(tester.testTextInput.isVisible, isFalse);
  });

  testWidgets('re-entering rename mid-slide focuses only the new field', (
    tester,
  ) async {
    await pump(
      tester,
      const GroupInfoSheet(
        groupId: 'g1',
        initial: GroupSheetLevel.rename,
        initialName: 'Hikers',
      ),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    await tester.pump(const Duration(milliseconds: 300));
    await tester.tap(find.bySemanticsLabel('Back').first);
    // Back in again just before the departing copy's 280ms focus timer: the
    // level reads "rename" once more while that copy is still mounted.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 270));
    await tester.tap(find.text('Rename group').last, warnIfMissed: false);
    tester.testTextInput.log.clear();
    await tester.pump(const Duration(milliseconds: 16));
    await tester.pump(const Duration(milliseconds: 100));
    expect(
      tester.testTextInput.log.map((call) => call.method),
      isNot(contains('TextInput.show')),
    );
    // The new copy still focuses once it has slid in.
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(tester.testTextInput.isVisible, isTrue);
  });

  testWidgets('an owner with members left is not offered Leave', (
    tester,
  ) async {
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'owner')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    expect(find.text('Leave group'), findsNothing);
  });

  testWidgets('a free member can submit accepted friends on the add page', (
    tester,
  ) async {
    final api = FakeApiClient((request) => <String, dynamic>{});
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        premiumLockProvider(
          PremiumFeature.unlimitedCircle,
        ).overrideWithValue(true),
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'member')),
        circleFriendsProvider.overrideWith(
          (_) async => [
            const CircleMember(
              friendshipId: 'f9',
              status: 'accepted',
              profile: CircleProfile(
                userId: 'u9',
                handle: 'lan',
                displayName: 'Lan',
                avatarUrl: null,
              ),
            ),
          ],
        ),
      ],
    );
    await tester.tap(find.text('Add members'));
    await tester.pumpAndSettle();
    // Nothing picked: the capsule reads "Add" and is inert.
    expect(find.byType(PremiumChip), findsNothing);
    await tester.tap(find.text('Add'));
    await tester.pumpAndSettle();
    expect(api.requests, isEmpty);

    await tester.tap(find.text('Lan'));
    await tester.pump();
    await tester.tap(find.text('Add (1)'));
    await tester.pumpAndSettle();

    expect(api.requests.single.method, 'POST');
    expect(api.requests.single.path, '/api/v1/chat-groups/g1/members');
    expect(api.requests.single.body, {
      'memberUserIds': ['u9'],
    });
    // Back on the first level once the add lands.
    expect(find.text('Add members'), findsOneWidget);
    expect(find.text('Lan'), findsNothing);
  });

  testWidgets('leave confirmation calls DELETE and resets selection', (
    tester,
  ) async {
    final api = FakeApiClient((request) => <String, dynamic>{});
    await pump(
      tester,
      const GroupInfoSheet(groupId: 'g1'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        circleSelectedViewProvider.overrideWith((_) => 'g1'),
        chatGroupDetailProvider(
          'g1',
        ).overrideWith((_) async => _detail(role: 'member')),
        circleFriendsProvider.overrideWith((_) async => const []),
      ],
    );
    final container = ProviderScope.containerOf(
      tester.element(find.byType(GroupInfoSheet)),
    );
    await tapVisible(tester, find.text('Leave group'));
    await tester.pumpAndSettle();
    // The dialog repeats the row's label ("Leave group", against "Stay"), so
    // scope to the alert or this finds the row behind the barrier.
    await tester.tap(
      find.descendant(
        of: find.byKey(kKalloConfirmSurface),
        matching: find.text('Leave group'),
      ),
    );
    await tester.pumpAndSettle();

    expect(api.requests.single.method, 'DELETE');
    expect(api.requests.single.path, '/api/v1/chat-groups/g1/leave');
    expect(container.read(circleSelectedViewProvider), isNull);
  });

  testWidgets('group feed empty state uses groupNoActivity', (tester) async {
    await pump(
      tester,
      Builder(
        builder:
            (context) => ThreadFeed(
              scope: 'g1',
              feed: const AsyncData(
                SharedMealFeedState(entries: [], nextCursor: null),
              ),
              header: const SizedBox.shrink(),
              onRefresh: () async {},
              onRetry: () {},
              onAddFriend: () {},
              emptyGroupTitle: tr(
                'groups.page.groupNoActivity',
                namedArgs: const {'name': 'Weekend hikers'},
              ),
            ),
      ),
      overrides: const [],
    );
    expect(
      find.text('Nothing has been shared in Weekend hikers yet.'),
      findsOneWidget,
    );
  });
}

Map<String, dynamic> _groupJson() => {
  'id': 'g1',
  'kind': 'group',
  'title': 'Weekend hikers',
  'updatedAt': '2026-07-18T00:00:00Z',
  'unread': false,
};

CircleMember _friend() => const CircleMember(
  friendshipId: 'f1',
  status: 'accepted',
  profile: CircleProfile(
    userId: 'u2',
    handle: 'mai',
    displayName: 'Mai',
    avatarUrl: null,
  ),
);

ChatGroupDetail _detail({required String role}) => ChatGroupDetail(
  id: 'g1',
  kind: 'group',
  name: 'Weekend hikers',
  myRole: role,
  members: const [
    ChatGroupMember(userId: 'owner', handle: 'me', role: 'owner'),
    ChatGroupMember(
      userId: 'u2',
      handle: 'mai',
      displayName: 'Mai',
      role: 'member',
      avatarUrl: null,
    ),
  ],
);
