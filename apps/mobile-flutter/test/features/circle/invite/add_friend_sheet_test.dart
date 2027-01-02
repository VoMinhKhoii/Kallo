import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/widgets/invite/add_friend_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/manage/friend_row.dart';
import 'package:kallo_mobile/features/circle/widgets/manage/more_button.dart';
import 'package:kallo_mobile/features/circle/widgets/states/add_friend_profile_error.dart';
import 'package:kallo_mobile/features/circle/widgets/states/add_friend_skeleton.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../app_fonts.dart';
import '../circle_feed_test_support.dart';

const _profilePath = '/api/v1/groups/profile';
const _friendsPath = '/api/v1/groups/friends';
const _linkPath = '/api/v1/invites';
const _code = '7kq2mxp9wb';

Map<String, dynamic> _profile(String handle, [String name = 'Alex Tran']) => {
  'profile': {'userId': 'me', 'handle': handle, 'displayName': name},
};

Map<String, dynamic> _friends(List<String> names) => {
  'circle': [
    for (final name in names)
      {
        'friendshipId': 'f-$name',
        'status': 'accepted',
        'profile': {'userId': 'id-$name', 'handle': name, 'displayName': name},
      },
  ],
};

class _Backend {
  static const friends = ['Minh Anh', 'Sarah K.', 'Jordan'];

  String handle = 'alextran';
  String displayName = 'Alex Tran';
  bool linkFails = false;
  Completer<void>? linkGate;
  final saves = <Completer<Map<String, dynamic>>>[];

  late final api = FakeApiClient((request) async {
    if (request.method == 'GET' && request.path == _profilePath) {
      return _profile(handle, displayName);
    }
    if (request.method == 'GET' && request.path == _linkPath) {
      if (linkGate != null) await linkGate!.future;
      if (linkFails) throw ApiError('SERVER_ERROR', 503, false, 'down');
      return {'code': _code, 'expiresAt': '2030-09-03T05:00:00Z'};
    }
    if (request.method == 'GET' && request.path == _friendsPath) {
      return _friends(friends);
    }
    if (request.method == 'POST' &&
        (request.path == _profilePath ||
            request.path == '$_profilePath/name')) {
      final save = Completer<Map<String, dynamic>>();
      saves.add(save);
      return save.future;
    }
    if (request.method == 'GET') return <String, dynamic>{};
    return unexpectedRequest(request);
  });

  int count(String method, String path) =>
      api.requests.where((r) => r.method == method && r.path == path).length;
}

Future<void> _open(WidgetTester tester, _Backend backend) async {
  await pumpCircleScreen(
    tester,
    Scaffold(
      body: Builder(
        builder:
            (context) => Center(
              child: TextButton(
                onPressed: () => showAddFriendSheet(context),
                child: const Text('open'),
              ),
            ),
      ),
    ),
    api: backend.api,
    size: const Size(390, 844),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

Future<void> _drain(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 5));
  await tester.pumpAndSettle();
}

Finder _button(String title) => find.widgetWithText(KalloButton, title);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  group('the invite link does not load', () {
    testWidgets('shows the link error in the loading footprint, friends stay', (
      tester,
    ) async {
      final backend = _Backend()..linkFails = true;
      await _open(tester, backend);

      expect(find.text("Couldn't load your invite link."), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
      expect(find.text("Couldn't load your circle"), findsNothing);
      expect(
        tester.getSize(find.byType(AddFriendProfileError)).height,
        AddFriendProfileSkeleton.extent,
      );
      final box = tester.getRect(find.byType(AddFriendProfileError));
      final message = tester.getRect(
        find.text("Couldn't load your invite link."),
      );
      final retry = tester.getRect(find.text('Try again'));
      expect(
        (message.top - box.top) - (box.bottom - retry.bottom),
        closeTo(0, 1),
      );
      expect(
        tester
            .getSize(
              find.ancestor(
                of: find.text('Try again'),
                matching: find.byType(CupertinoButton),
              ),
            )
            .height,
        greaterThanOrEqualTo(44),
      );
      expect(find.byType(FriendRow), findsNWidgets(3));
      expect(
        tester.widget<MoreButton>(find.byType(MoreButton).first).onPressed,
        isNotNull,
      );
      expect(_button('Share link'), findsNothing);
    });

    testWidgets('Try again refetches only the link and holds its place', (
      tester,
    ) async {
      final backend = _Backend()..linkFails = true;
      await _open(tester, backend);
      final linkFetches = backend.count('GET', _linkPath);
      final friendFetches = backend.count('GET', _friendsPath);

      backend
        ..linkFails = false
        ..linkGate = Completer<void>();
      await tester.tap(find.text('Try again'));
      await tester.pump();

      expect(find.byType(AddFriendProfileSkeleton), findsNothing);
      expect(find.text("Couldn't load your invite link."), findsOneWidget);
      expect(
        find.descendant(
          of: find.byType(AddFriendProfileError),
          matching: find.byType(CupertinoActivityIndicator),
        ),
        findsOneWidget,
      );
      expect(backend.count('GET', _linkPath), linkFetches + 1);

      backend.linkGate!.complete();
      await tester.pumpAndSettle();

      expect(find.textContaining('/i/$_code'), findsOneWidget);
      expect(_button('Share link'), findsOneWidget);
      expect(backend.count('GET', _friendsPath), friendFetches);
    });

    testWidgets('the error box grows to fit large text', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final backend = _Backend()..linkFails = true;
      await _open(tester, backend);

      expect(tester.takeException(), isNull);
      expect(
        tester.getSize(find.byType(AddFriendProfileError)).height,
        greaterThan(AddFriendProfileSkeleton.extent),
      );
    });
  });

  testWidgets('friends are the Manage rows, with no hairlines between them', (
    tester,
  ) async {
    await _open(tester, _Backend());

    expect(find.byType(FriendRow), findsNWidgets(3));
    expect(find.byType(MoreButton), findsNWidgets(3));
    expect(find.text('Remove'), findsNothing);

    final rows = find.byType(FriendRow);
    final firstBottom = tester.getBottomLeft(rows.at(0)).dy;
    final secondTop = tester.getTopLeft(rows.at(1)).dy;
    expect(secondTop, firstBottom);
    expect(
      tester.getTopLeft(rows.at(2)).dy,
      tester.getBottomLeft(rows.at(1)).dy,
    );
  });

  testWidgets(
    'a refused copy shows the whole link, selectable, and keeps Share',
    (tester) async {
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') {
          throw PlatformException(code: 'denied');
        }
        return null;
      });
      addTearDown(
        () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
      );
      await _open(tester, _Backend());

      final hint = find.textContaining('Expires Tue');
      expect(hint, findsOneWidget);
      expect(find.byType(SelectableText), findsNothing);
      await tester.tap(find.bySemanticsLabel('Copy'));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(
        find.text("Couldn't copy. Touch and hold the link instead."),
        findsOneWidget,
      );
      expect(hint, findsNothing);
      expect(find.text('Link copied'), findsNothing);
      final link = tester.widget<SelectableText>(find.byType(SelectableText));
      expect(link.data, endsWith('/i/$_code'));
      expect(link.maxLines, isNull);
      expect(_button('Share link'), findsOneWidget);
    },
  );

  testWidgets('the link has no edit action, only copy and share', (
    tester,
  ) async {
    await _open(tester, _Backend());
    expect(find.bySemanticsLabel('Copy'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('[Ee]dit')), findsNothing);
  });

  group('editing the display name', () {
    Finder field() => find.byType(EditableText).first;
    final save = find.widgetWithText(CupertinoButton, 'Save');

    Future<void> name(WidgetTester tester, String text) async {
      await tester.enterText(field(), text);
      await tester.pump();
    }

    testWidgets('Save shows only while the name differs from the saved one', (
      tester,
    ) async {
      await _open(tester, _Backend());
      expect(tester.widget<EditableText>(field()).controller.text, 'Alex Tran');
      expect(find.bySemanticsLabel('Edit display name'), findsNothing);
      expect(save, findsNothing);
      for (final (text, offered) in [
        ('Alex Tra', true),
        ('Alex Tran', false),
        ('Alex Tran ', false),
        ('', false),
        ('Alex', true),
      ]) {
        await name(tester, text);
        expect(save, offered ? findsOneWidget : findsNothing, reason: text);
      }
      expect(_button('Cancel'), findsNothing);
      final box = tester.getRect(save);
      expect(box.left, greaterThan(tester.getRect(field()).right - 1));
      expect(box.height, greaterThanOrEqualTo(44));
      expect(
        tester.getCenter(find.text('Save')).dy,
        closeTo(tester.getCenter(field()).dy, 1.5),
      );
      expect(
        tester.getTopLeft(field()).dx,
        tester.getTopLeft(find.text('Display name')).dx,
      );
    });

    testWidgets('a failed save errors in red under the field, no toast', (
      tester,
    ) async {
      final backend = _Backend();
      await _open(tester, backend);
      await name(tester, 'Alex T');
      await tester.tap(save);
      await tester.pump();
      expect(backend.saves, hasLength(1));
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(backend.saves, hasLength(1));

      backend.saves.single.completeError(Exception('offline'));
      await tester.pumpAndSettle();

      final error = find.text("Couldn't update your name");
      expect(error, findsOneWidget);
      expect(tester.widget<Text>(error).style?.color, KalloColors.danger);
      expect(
        tester.getRect(error).top,
        greaterThan(tester.getRect(field()).bottom),
      );

      await name(tester, 'Alex Tr');
      expect(error, findsNothing);
      await tester.tap(save);
      await tester.pump();
      expect(backend.saves, hasLength(2));
      backend.displayName = 'Alex Tr';
      backend.saves.last.complete(_profile('alextran', 'Alex Tr'));
      await tester.pumpAndSettle();

      expect(save, findsNothing);
      expect(find.text('Display name updated'), findsOneWidget);
      await _drain(tester);
    });

    testWidgets('a late success leaves a newer name edit open', (tester) async {
      final backend = _Backend();
      await _open(tester, backend);
      await name(tester, 'Alex T');
      await tester.tap(save);
      await tester.pump();
      await name(tester, 'Alex Newer');

      backend.displayName = 'Alex T';
      backend.saves.single.complete(_profile('alextran', 'Alex T'));
      await tester.pumpAndSettle();

      expect(save, findsOneWidget);
      expect(
        tester.widget<EditableText>(field()).controller.text,
        'Alex Newer',
      );
      expect(find.text('Display name updated'), findsNothing);
      await _drain(tester);
    });
  });
}
