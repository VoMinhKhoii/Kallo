import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_thread_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/thread/reply_pill.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/avatar/profile_avatar.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  final field = find.byKey(const Key('reply-composer'));
  final send = find.byKey(const Key('reply-send'));
  final count = find.byKey(const Key('reply-count'));
  final unconfirmed = find.text(
    'Couldn’t confirm your reply. Send again to retry.',
  );
  final toast = find.text("Couldn't post your reply");

  late List<Map<String, dynamic>> replies;
  late FutureOr<Object?> Function(Map<String, dynamic> body) answer;

  FakeApiClient api() => FakeApiClient((request) {
    if (request.path == '/api/v1/groups/friends/feed') {
      return pageJson([entryJson('s1')], null);
    }
    if (request.path.startsWith('/api/v1/chat-groups')) {
      return {'groups': <dynamic>[]};
    }
    if (request.path == '/api/v1/groups/shares/reply') {
      final body = request.body! as Map<String, dynamic>;
      replies.add(body);
      return answer(body);
    }
    if (request.path.startsWith('/api/v1/groups/shares/')) {
      return {'entry': entryJson('s1')};
    }
    return readMarker(request);
  });

  setUp(() {
    replies = [];
    answer = (body) => replyJson(body['replyId'] as String);
  });

  Future<void> pumpThread(WidgetTester tester, {double scale = 1}) =>
      pumpCircleScreen(
        tester,
        Builder(
          builder:
              (context) => MediaQuery(
                data: MediaQuery.of(
                  context,
                ).copyWith(textScaler: TextScaler.linear(scale)),
                child: const RepaintBoundary(
                  key: Key('thread-pixels'),
                  child: CircleThreadScreen(shareId: 's1'),
                ),
              ),
        ),
        api: api(),
        size: const Size(390, 844),
      );

  Future<void> type(WidgetTester tester, String text) async {
    await tester.enterText(field, text);
    await tester.pumpAndSettle();
  }

  Future<void> clearToasts(WidgetTester tester) async {
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
  }

  group('length', () {
    testWidgets('the counter shows from 450 and Send stops past 500', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await pumpThread(tester);

      await type(tester, '  ${'a' * 449}  ');
      expect(count, findsNothing);

      await type(tester, 'a' * 450);
      expect(find.text('450 / 500'), findsOneWidget);
      expect(
        tester.widget<Text>(find.text('450 / 500')).style?.color,
        isNot(KalloColors.danger),
      );
      expect(
        tester.getSemantics(count).label,
        '450 of 500 characters',
        reason: 'the count is spoken as a sentence, not as a slash',
      );

      await type(tester, 'a' * 501);
      expect(
        tester.widget<Text>(find.text('501 / 500')).style?.color,
        KalloColors.danger,
      );
      final node = tester.getSemantics(send).getSemanticsData();
      expect(node.hasAction(SemanticsAction.tap), isFalse);

      await tester.tap(send, warnIfMissed: false);
      await tester.testTextInput.receiveAction(TextInputAction.send);
      await tester.pumpAndSettle();
      expect(replies, isEmpty);
      expect(toast, findsNothing, reason: 'no toast for an over-long draft');
      expect(tester.widget<TextField>(field).controller!.text, 'a' * 501);

      await type(tester, '${'a' * 500}\n');
      expect(find.text('500 / 500'), findsOneWidget);
      await tester.tap(send);
      await tester.pumpAndSettle();
      expect(replies.single['body'], 'a' * 500);
      semantics.dispose();
    });

    testWidgets('the counter sits on the text column, unclipped', (
      tester,
    ) async {
      await pumpThread(tester);
      await type(tester, 'a' * 480);
      final text = tester.getRect(find.text('480 / 500'));
      final editable = tester.getRect(find.byType(EditableText));
      expect(text.left, closeTo(editable.left, 0.5));
      final painter = tester.renderObject<RenderParagraph>(
        find.text('480 / 500'),
      );
      expect(painter.didExceedMaxLines, isFalse);
    });
  });

  group('sending', () {
    testWidgets('a lost answer keeps the draft, says so once, retries the id', (
      tester,
    ) async {
      await pumpThread(tester);
      answer = (_) => throw TimeoutException('lost');
      await type(tester, 'Line one\nLine two');
      await tester.tap(send);
      await tester.pump();

      expect(unconfirmed, findsOneWidget);
      expect(toast, findsOneWidget);
      expect(tester.widget<Text>(unconfirmed).style?.color, KalloColors.danger);
      expect(replies.single['body'], 'Line one\nLine two');
      await clearToasts(tester);

      answer = (body) => replyJson(body['replyId'] as String);
      await tester.tap(send);
      await tester.pumpAndSettle();
      expect(replies[1]['replyId'], replies[0]['replyId']);
      expect(unconfirmed, findsNothing);
      expect(tester.widget<TextField>(field).controller!.text, isEmpty);

      await type(tester, 'Line one\nLine two');
      await tester.tap(send);
      await tester.pumpAndSettle();
      expect(replies[2]['replyId'], isNot(replies[0]['replyId']));
    });

    testWidgets('a definite refusal shows the generic toast only', (
      tester,
    ) async {
      await pumpThread(tester);
      answer = (_) => throw ApiError('FORBIDDEN', 403, false, 'no');
      await type(tester, 'Hello');
      await tester.tap(send);
      await tester.pump();
      expect(toast, findsOneWidget);
      expect(unconfirmed, findsNothing);
      expect(tester.widget<TextField>(field).controller!.text, 'Hello');
      await clearToasts(tester);
    });

    testWidgets('editing after an unconfirmed send clears the line', (
      tester,
    ) async {
      await pumpThread(tester);
      answer = (_) => throw ApiError('DOWN', 503, true, 'down');
      await type(tester, 'Hello');
      await tester.tap(send);
      await tester.pump();
      expect(unconfirmed, findsOneWidget);
      await clearToasts(tester);

      await type(tester, 'Hello!');
      expect(unconfirmed, findsNothing);
    });

    testWidgets('closing a sending thread still updates the open feed', (
      tester,
    ) async {
      final showThread = ValueNotifier(true);
      addTearDown(showThread.dispose);
      final held = Completer<Object?>();
      answer = (_) => held.future;
      await pumpCircleScreen(
        tester,
        ValueListenableBuilder(
          valueListenable: showThread,
          builder:
              (_, open, _) =>
                  open
                      ? const CircleThreadScreen(shareId: 's1')
                      : const SizedBox(),
        ),
        api: api(),
      );
      final container = ProviderScope.containerOf(
        tester.element(field),
        listen: false,
      );
      final feed = sharedMealFeedProvider(null);
      holdProvider(container, feed);
      await type(tester, 'Hello');
      await tester.tap(send);
      await tester.pump();
      showThread.value = false;
      await tester.pumpAndSettle();
      expect(field, findsNothing);
      held.complete(replyJson(replies.single['replyId'] as String));
      await tester.pumpAndSettle();
      final post = container.read(feed).requireValue.entries.single;
      expect(post.repliesTotal, 1);
      expect(post.replies.single.id, replies.single['replyId']);
      expect(tester.takeException(), isNull);
    });

    testWidgets('fast double taps send one request', (tester) async {
      await pumpThread(tester);
      final held = Completer<Object?>();
      answer = (_) => held.future;
      await type(tester, 'Hello');
      await tester.tap(send);
      await tester.tap(send, warnIfMissed: false);
      await tester.testTextInput.receiveAction(TextInputAction.send);
      await tester.pump();
      expect(replies, hasLength(1));
      held.complete(replyJson(replies.single['replyId'] as String));
      await tester.pumpAndSettle();
      expect(replies, hasLength(1));
    });
  });

  group('pill layout', () {
    Rect disc(WidgetTester tester) => tester.getRect(
      find.descendant(
        of: find.byType(ReplyPill),
        matching: find.byType(ProfileAvatarDisc),
      ),
    );

    RenderEditable editable(WidgetTester tester) =>
        tester
            .state<EditableTextState>(find.byType(EditableText))
            .renderEditable;

    double firstLineCentre(WidgetTester tester) {
      final box = editable(tester);
      return box.localToGlobal(Offset.zero).dy + box.preferredLineHeight / 2;
    }

    for (final (scale, lift) in [(1.0, 1.0), (1.3, 0.0)]) {
      testWidgets('one line sits ${lift}pt over the disc centre at ${scale}x', (
        tester,
      ) async {
        await pumpThread(tester, scale: scale);
        final pill = tester.getRect(find.byType(ReplyPill));
        final face = disc(tester);
        expect(firstLineCentre(tester), closeTo(face.center.dy - lift, 0.25));
        if (scale == 1) {
          expect(face.top - pill.top, closeTo(face.left - pill.left, 0.5));
        }
        expect(face.top - pill.top, greaterThanOrEqualTo(kReplyGapFloor));
        expect(pill.bottom - face.bottom, greaterThanOrEqualTo(kReplyGapFloor));

        final hint = tester.getRect(find.text('Reply to Hà…'));
        final line = editable(tester);
        expect(
          hint.top,
          closeTo(line.localToGlobal(Offset.zero).dy, 0.5),
          reason: 'placeholder and draft share one line box',
        );

        await tester.tap(field);
        await tester.pumpAndSettle();
        expect(tester.getRect(find.byType(ReplyPill)), pill);
        expect(disc(tester), face);
        await type(tester, 'Ở đây gặp nhé');
        final typed = tester.getRect(find.byType(ReplyPill));
        expect((typed.top, typed.bottom), (pill.top, pill.bottom));
        expect(disc(tester), face);
        expect(firstLineCentre(tester), closeTo(face.center.dy - lift, 0.25));
      });
    }

    testWidgets('the printed reply sits level with the avatar', (tester) async {
      await pumpThread(tester);
      await type(tester, 'How long do you soak the oats?');
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      final boundary = tester.renderObject<RenderRepaintBoundary>(
        find.byKey(const Key('thread-pixels')),
      );
      final box = editable(tester);
      final field =
          box.localToGlobal(Offset.zero, ancestor: boundary) & box.size;
      final avatar = boundary.globalToLocal(disc(tester).center);
      const ratio = 2.0;
      final ink = await tester.runAsync(() async {
        final image = await boundary.toImage(pixelRatio: ratio);
        final pixels = await image.toByteData(
          format: ui.ImageByteFormat.rawRgba,
        );
        final width = image.width;
        image.dispose();
        final rows = <int>[];
        for (
          var y = (field.top * ratio).ceil();
          y < field.bottom * ratio;
          y++
        ) {
          for (
            var x = (field.left * ratio).ceil();
            x < field.right * ratio;
            x++
          ) {
            if (pixels!.getUint8((y * width + x) * 4 + 1) < 170) {
              rows.add(y);
              break;
            }
          }
        }
        return rows;
      });
      expect(ink, isNotEmpty);
      final inkCenter = (ink!.first + ink.last + 1) / (2 * ratio);
      expect(inkCenter, closeTo(avatar.dy, 0.5));
    });

    testWidgets('the resting pill is 44 with 8 around the disc', (
      tester,
    ) async {
      await pumpThread(tester);
      final pill = tester.getRect(find.byType(ReplyPill));
      final face = disc(tester);
      expect(pill.height, closeTo(KalloIcons.hit, 0.5));
      expect(face.top - pill.top, closeTo(8, 0.5));
      expect(pill.bottom - face.bottom, closeTo(8, 0.5));
    });

    testWidgets('wrapping keeps the disc top-left and Send at the bottom', (
      tester,
    ) async {
      await pumpThread(tester);
      final resting = tester.getRect(find.byType(ReplyPill));
      final face = disc(tester);
      final line = editable(tester).preferredLineHeight;

      await type(tester, 'one\ntwo');
      var pill = tester.getRect(find.byType(ReplyPill));
      expect(pill.height, closeTo(resting.height + line, 0.5));
      expect(pill.bottom, closeTo(resting.bottom, 0.5));
      expect(disc(tester).top - pill.top, closeTo(face.top - resting.top, 0.5));
      expect(
        firstLineCentre(tester),
        closeTo(disc(tester).center.dy - 1, 0.25),
      );
      expect(tester.getRect(send).bottom, closeTo(pill.bottom, 0.5));

      await type(tester, List.generate(7, (i) => 'line $i').join('\n'));
      pill = tester.getRect(find.byType(ReplyPill));
      expect(pill.height, closeTo(resting.height + 3 * line, 0.5));
      expect(disc(tester).top - pill.top, closeTo(face.top - resting.top, 0.5));
      expect(tester.getRect(send).bottom, closeTo(pill.bottom, 0.5));
    });
  });
}

const double kReplyGapFloor = 7.5;
