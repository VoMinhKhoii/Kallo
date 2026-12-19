import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/logic/replies/reply_draft.dart';
import 'package:kallo_mobile/features/circle/logic/replies/reply_sender.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

import '../circle_feed_test_support.dart';

void main() {
  group('reply draft rules', () {
    test('length counts the trimmed draft in UTF-16 code units', () {
      expect(replyLength('  abc \n'), 3);
      expect(replyLength('a\nb'), 3);
      expect(replyLength('🍜'), 2);
    });

    test('the counter starts at 450 and the limit sits at 500', () {
      expect(replyCountShown('a' * 449), isFalse);
      expect(replyCountShown('a' * 450), isTrue);
      expect(replyTooLong('  ${'a' * 500}  '), isFalse);
      expect(replyTooLong('a' * 501), isTrue);
      expect(replyTooLong('🍜' * 251), isTrue);
    });

    test('only a lost or 5xx answer leaves the outcome unknown', () {
      expect(replyOutcomeUnknown(TimeoutException('slow')), isTrue);
      expect(replyOutcomeUnknown(StateError('socket')), isTrue);
      expect(replyOutcomeUnknown(ApiError('X', 503, true, 'down')), isTrue);
      expect(replyOutcomeUnknown(ApiError('X', 408, true, 'slow')), isTrue);
      for (final status in [400, 401, 403, 404, 429]) {
        expect(
          replyOutcomeUnknown(ApiError('X', status, false, 'no')),
          isFalse,
          reason: '$status',
        );
      }
    });

    test('an unchanged draft keeps its attempt, any edit starts a new one', () {
      var ids = 0;
      String next() => 'id-${++ids}';
      final first = replyAttemptFor('Hi', null, next);
      expect(first.replyId, 'id-1');
      expect(replyAttemptFor('Hi', first, next), same(first));
      expect(replyAttemptFor('Hi!', first, next).replyId, 'id-2');
    });
  });

  group('ReplySender', () {
    late List<Object?> bodies;
    late Object? Function(Map<String, dynamic> body) answer;
    late FakeApiClient api;
    late TextEditingController draft;
    late ReplySender sender;
    late ProviderContainer ref;
    var ids = 0;

    setUp(() {
      bodies = [];
      ids = 0;
      api = FakeApiClient((request) {
        if (request.path.startsWith('/api/v1/chat-groups')) {
          return {'groups': <dynamic>[]};
        }
        if (request.path == '/api/v1/groups/shares/reply') {
          final body = request.body! as Map<String, dynamic>;
          bodies.add(body);
          return answer(body);
        }
        return unexpectedRequest(request);
      });
      ref = makeContainer(api);
      draft = TextEditingController();
      sender = ReplySender(draft, newId: () => 'id-${++ids}');
    });

    tearDown(() {
      sender.dispose();
      draft.dispose();
    });

    String idOf(int index) =>
        (bodies[index]! as Map<String, dynamic>)['replyId'] as String;

    Future<ReplyOutcome?> send() => sender.send(ref, shareId: 's1');

    test(
      'an unconfirmed send keeps the draft and retries under its id',
      () async {
        answer = (_) => throw TimeoutException('lost');
        draft.text = '  Line one\nLine two  ';

        expect(await send(), ReplyOutcome.unconfirmed);
        expect(sender.unconfirmed, isTrue);
        expect(draft.text, '  Line one\nLine two  ');
        expect(
          (bodies.single! as Map<String, dynamic>)['body'],
          'Line one\nLine two',
        );

        draft.selection = const TextSelection.collapsed(offset: 3);
        expect(sender.unconfirmed, isTrue, reason: 'a cursor move is no edit');

        answer = (body) => replyJson(body['replyId'] as String);
        expect(await send(), ReplyOutcome.posted);
        expect(idOf(1), idOf(0));
        expect(draft.text, isEmpty);
        expect(sender.unconfirmed, isFalse);

        draft.text = '  Line one\nLine two  ';
        await send();
        expect(
          idOf(2),
          isNot(idOf(0)),
          reason: 'a new message after a success',
        );
      },
    );

    test(
      'editing the draft clears the hint and starts a new attempt',
      () async {
        answer = (_) => throw ApiError('DOWN', 503, true, 'down');
        draft.text = 'Hello';
        await send();
        expect(sender.unconfirmed, isTrue);

        draft.text = 'Hello there';
        expect(sender.unconfirmed, isFalse);
        draft.text = 'Hello';
        await send();
        expect(idOf(1), isNot(idOf(0)));
      },
    );

    test('a definite refusal fails without the unconfirmed hint', () async {
      answer = (_) => throw ApiError('RATE_LIMITED', 429, true, 'slow');
      draft.text = 'Hello';
      expect(await send(), ReplyOutcome.failed);
      expect(sender.unconfirmed, isFalse);
      expect(draft.text, 'Hello');
    });

    test('one request at a time, nothing sent over the limit', () async {
      final held = Completer<Object?>();
      answer = (_) => held.future;
      draft.text = 'Hello';
      final first = send();
      expect(sender.submitting, isTrue);
      expect(await send(), isNull);
      held.complete(replyJson('id-1'));
      await first;
      expect(bodies, hasLength(1));

      draft.text = 'a' * 501;
      expect(await send(), isNull);
      expect(bodies, hasLength(1));
      draft.text = 'a' * 500;
      answer = (body) => replyJson(body['replyId'] as String);
      expect(await send(), ReplyOutcome.posted);
    });

    test('a late answer never clears or flags newer text', () async {
      final held = Completer<Object?>();
      answer = (_) => held.future;
      draft.text = 'Hello';
      final pending = send();
      draft.text = 'Hello, newer';
      held.completeError(TimeoutException('lost'));
      expect(await pending, ReplyOutcome.unconfirmed);
      expect(sender.unconfirmed, isFalse);
      expect(draft.text, 'Hello, newer');

      final late = Completer<Object?>();
      answer = (_) => late.future;
      final posting = send();
      draft.text = 'Typed while sending';
      late.complete(replyJson('server'));
      expect(await posting, ReplyOutcome.posted);
      expect(draft.text, 'Typed while sending');
    });

    test('a sender disposed mid-flight stays quiet', () async {
      final held = Completer<Object?>();
      answer = (_) => held.future;
      final text = TextEditingController(text: 'Hello');
      final leaving = ReplySender(text);
      var notified = 0;
      leaving.addListener(() => notified++);
      final pending = leaving.send(ref, shareId: 's1');
      expect(notified, 1);
      leaving.dispose();
      held.completeError(TimeoutException('lost'));
      expect(await pending, isNull);
      expect(notified, 1);
      text.dispose();
    });
  });
}
