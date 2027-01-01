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

Map<String, dynamic> _profile(String handle) => {
  'profile': {'userId': 'me', 'handle': handle, 'displayName': 'Alex Tran'},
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
  bool profileFails = false;
  Completer<void>? profileGate;
  final saves = <Completer<Map<String, dynamic>>>[];

  late final api = FakeApiClient((request) async {
    if (request.method == 'GET' && request.path == _profilePath) {
      if (profileGate != null) await profileGate!.future;
      if (profileFails) throw ApiError('SERVER_ERROR', 503, false, 'down');
      return _profile(handle);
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

KalloButton _buttonWidget(WidgetTester tester, String title) =>
    tester.widget<KalloButton>(_button(title));

Finder get _field => find.byType(EditableText).last;

Future<void> _startEditing(WidgetTester tester) async {
  await tester.tap(find.bySemanticsLabel('Edit your link'));
  await tester.pumpAndSettle();
}

Future<void> _type(WidgetTester tester, String text) async {
  await tester.enterText(_field, text);
  await tester.pump();
}

String _draft(WidgetTester tester) =>
    tester.widget<EditableText>(_field).controller.text;

Future<void> _startNaming(WidgetTester tester) async {
  await tester.tap(find.bySemanticsLabel('Edit display name'));
  await tester.pumpAndSettle();
}

void _expectSaveAboveCancel(WidgetTester tester) {
  final save = tester.getRect(_button('Save'));
  final cancel = tester.getRect(_button('Cancel'));
  expect(save.bottom, lessThan(cancel.top));
  expect(save.left, cancel.left);
  expect(save.width, cancel.width);
}

Map<String, dynamic> _sent(Request request) =>
    request.body! as Map<String, dynamic>;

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
      final backend = _Backend()..profileFails = true;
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

    testWidgets('Try again refetches only the profile and holds its place', (
      tester,
    ) async {
      final backend = _Backend()..profileFails = true;
      await _open(tester, backend);
      final profileFetches = backend.count('GET', _profilePath);
      final friendFetches = backend.count('GET', _friendsPath);

      backend
        ..profileFails = false
        ..profileGate = Completer<void>();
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
      expect(backend.count('GET', _profilePath), profileFetches + 1);

      backend.profileGate!.complete();
      await tester.pumpAndSettle();

      expect(find.textContaining('/invite/alextran'), findsOneWidget);
      expect(_button('Share link'), findsOneWidget);
      expect(backend.count('GET', _friendsPath), friendFetches);
    });

    testWidgets('the error box grows to fit large text', (tester) async {
      tester.platformDispatcher.textScaleFactorTestValue = 2;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final backend = _Backend()..profileFails = true;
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

      final hint = find.text(tr('groups.invite.description'));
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
      expect(link.data, endsWith('/invite/alextran'));
      expect(link.maxLines, isNull);
      expect(_button('Share link'), findsOneWidget);
    },
  );

  group('editing the link', () {
    testWidgets('Save is filled, Cancel plain, and Share waits for either', (
      tester,
    ) async {
      await _open(tester, _Backend());
      await _startEditing(tester);

      expect(_button('Share link'), findsNothing);
      expect(_buttonWidget(tester, 'Save').variant, KalloButtonVariant.primary);
      expect(_buttonWidget(tester, 'Cancel').variant, KalloButtonVariant.ghost);
      _expectSaveAboveCancel(tester);

      await tester.tap(_button('Cancel'));
      await tester.pumpAndSettle();
      expect(_button('Share link'), findsOneWidget);
    });

    testWidgets('a taken link stays typed, errors inline, blocks that ending', (
      tester,
    ) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startEditing(tester);
      await _type(tester, 'minhanh');
      await tester.tap(_button('Save'));
      await tester.pump();

      backend.saves.single.completeError(
        ApiError('CONFLICT', 409, false, 'taken'),
      );
      await tester.pumpAndSettle();

      expect(_draft(tester), 'minhanh');
      expect(find.text('That link is taken. Try a different one.'), findsOne);
      expect(_buttonWidget(tester, 'Save').disabled, isTrue);
      expect(_button('Share link'), findsNothing);

      await _type(tester, 'minh_anh');
      expect(
        find.text('That link is taken. Try a different one.'),
        findsNothing,
      );
      expect(_buttonWidget(tester, 'Save').disabled, isFalse);

      await _type(tester, '@MinhAnh ');
      expect(find.text('That link is taken. Try a different one.'), findsOne);
      expect(_buttonWidget(tester, 'Save').disabled, isTrue);
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pump();
      expect(backend.saves, hasLength(1));
      await _drain(tester);
    });

    testWidgets('a network failure errors inline and allows a retry', (
      tester,
    ) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startEditing(tester);
      await _type(tester, 'minhanh');
      await tester.tap(_button('Save'));
      await tester.pump();

      backend.saves.single.completeError(Exception('offline'));
      await tester.pumpAndSettle();

      expect(find.text("Couldn't update the link"), findsOneWidget);
      expect(_draft(tester), 'minhanh');
      expect(_buttonWidget(tester, 'Save').disabled, isFalse);

      await tester.tap(_button('Save'));
      await tester.pump();
      expect(backend.saves, hasLength(2));
      expect(find.text("Couldn't update the link"), findsNothing);

      backend.handle = 'minhanh';
      backend.saves.last.complete(_profile('minhanh'));
      await tester.pumpAndSettle();
      expect(find.textContaining('/invite/minhanh'), findsOneWidget);
      expect(_button('Share link'), findsOneWidget);
      await _drain(tester);
    });

    for (final succeeds in [true, false]) {
      testWidgets(
        'a late ${succeeds ? 'success' : 'conflict'} leaves a newer edit alone',
        (tester) async {
          final backend = _Backend();
          await _open(tester, backend);
          await _startEditing(tester);
          await _type(tester, 'minhanh');
          await tester.tap(_button('Save'));
          await tester.pump();
          await _type(tester, 'alex_newer');

          if (succeeds) {
            backend.handle = 'minhanh';
            backend.saves.single.complete(_profile('minhanh'));
          } else {
            backend.saves.single.completeError(
              ApiError('CONFLICT', 409, false, 'taken'),
            );
          }
          await tester.pumpAndSettle();

          expect(_draft(tester), 'alex_newer');
          expect(_button('Save'), findsOneWidget);
          expect(_button('Share link'), findsNothing);
          expect(
            find.text('That link is taken. Try a different one.'),
            findsNothing,
          );
          expect(find.text("Couldn't update the link"), findsNothing);
          expect(_buttonWidget(tester, 'Save').disabled, isFalse);

          if (!succeeds) {
            await _type(tester, 'minhanh');
            expect(
              find.text('That link is taken. Try a different one.'),
              findsOne,
            );
          }
          await _drain(tester);
        },
      );
    }

    testWidgets('a save that matches the draft closes the editor', (
      tester,
    ) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startEditing(tester);
      await _type(tester, 'minhanh');
      await tester.tap(_button('Save'));
      await tester.pump();

      backend.handle = 'minhanh';
      backend.saves.single.complete(_profile('minhanh'));
      await tester.pumpAndSettle();

      expect(_button('Save'), findsNothing);
      expect(find.text('Link updated'), findsOneWidget);
      expect(find.textContaining('/invite/minhanh'), findsOneWidget);
      await _drain(tester);
    });
  });

  group('editing the display name', () {
    testWidgets(
      'uses the link editor actions: filled Save, plain Cancel below',
      (tester) async {
        await _open(tester, _Backend());
        await _startNaming(tester);

        expect(find.bySemanticsLabel('Edit display name'), findsNothing);
        expect(
          _buttonWidget(tester, 'Save').variant,
          KalloButtonVariant.primary,
        );
        expect(
          _buttonWidget(tester, 'Cancel').variant,
          KalloButtonVariant.ghost,
        );
        _expectSaveAboveCancel(tester);

        await tester.tap(_button('Cancel'));
        await tester.pumpAndSettle();
        expect(_button('Save'), findsNothing);
        expect(find.text('Alex Tran'), findsOneWidget);
      },
    );

    testWidgets('a failed save errors in red under the field, no toast', (
      tester,
    ) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startNaming(tester);
      await tester.enterText(find.byType(EditableText).first, 'Alex T');
      await tester.tap(_button('Save'));
      await tester.pump();
      expect(_buttonWidget(tester, 'Cancel').disabled, isTrue);

      backend.saves.single.completeError(Exception('offline'));
      await tester.pumpAndSettle();

      final error = find.text("Couldn't update your name");
      expect(error, findsOneWidget);
      expect(tester.widget<Text>(error).style?.color, KalloColors.danger);
      expect(
        find.text('The name your circle sees on shared meals.'),
        findsNothing,
      );
      final field = tester.getRect(find.byType(EditableText).first);
      expect(tester.getRect(error).top - field.bottom, lessThan(16));
      expect(_buttonWidget(tester, 'Save').disabled, isFalse);
      expect(_buttonWidget(tester, 'Cancel').disabled, isFalse);

      await tester.enterText(find.byType(EditableText).first, 'Alex Tr');
      await tester.pump();
      expect(error, findsNothing);

      await tester.tap(_button('Save'));
      await tester.pump();
      expect(backend.saves, hasLength(2));
      backend.saves.last.complete(_profile('alextran'));
      await tester.pumpAndSettle();

      expect(_button('Save'), findsNothing);
      expect(find.text('Display name updated'), findsOneWidget);
      await _drain(tester);
    });

    testWidgets('a late success leaves a newer name edit open', (tester) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startNaming(tester);
      await tester.enterText(find.byType(EditableText).first, 'Alex T');
      await tester.tap(_button('Save'));
      await tester.pump();
      await tester.enterText(find.byType(EditableText).first, 'Alex Newer');
      await tester.pump();

      backend.saves.single.complete(_profile('alextran'));
      await tester.pumpAndSettle();

      expect(_button('Save'), findsOneWidget);
      expect(
        tester
            .widget<EditableText>(find.byType(EditableText).first)
            .controller
            .text,
        'Alex Newer',
      );
      expect(find.text('Display name updated'), findsNothing);
      await _drain(tester);
    });

    testWidgets('a queued name edit never resubmits the link', (tester) async {
      final backend = _Backend();
      await _open(tester, backend);
      await _startEditing(tester);
      await _type(tester, 'minhanh');
      await tester.tap(_button('Save'));
      await tester.pump();

      await tester.tap(find.bySemanticsLabel('Edit display name'));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.enterText(find.byType(EditableText).first, 'Alex T');
      await tester.tap(_button('Save').first);
      await tester.pump();
      expect(backend.saves, hasLength(1));

      backend.handle = 'minhanh';
      backend.saves.first.complete(_profile('minhanh'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));

      final posts = backend.api.requests.where((r) => r.method == 'POST');
      expect(posts, hasLength(2));
      expect(_sent(posts.first), {'handle': 'minhanh'});
      expect(posts.last.path, '$_profilePath/name');
      expect(_sent(posts.last), {'displayName': 'Alex T'});

      backend.saves.last.complete(_profile('minhanh'));
      await tester.pumpAndSettle();
      expect(find.textContaining('/invite/minhanh'), findsOneWidget);
      await _drain(tester);
    });
  });
}
