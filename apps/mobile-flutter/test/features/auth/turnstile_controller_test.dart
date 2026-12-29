import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/auth/providers/turnstile_controller.dart';
import 'package:kallo_mobile/features/auth/widgets/turnstile_view.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// The controller reads the messages `app/auth/turnstile/route.ts` posts, and
/// decides when a send may go. A check that could not run never holds the
/// form: the server decides whether a request without a token is accepted.
void main() {
  test('holds the send until a token arrives, then spends it on reset', () {
    var resets = 0;
    final c =
        TurnstileController()..attach(({required reload}) {
          expect(reload, isFalse);
          resets++;
        });
    addTearDown(c.dispose);
    expect(c.ready, isFalse);

    c.handleMessage('{"type":"token","token":"tok-1"}');
    expect(c.token, 'tok-1');
    expect(c.ready, isTrue);

    c.reset();
    expect(c.token, isNull);
    expect(c.ready, isFalse);
    expect(resets, 1);
  });

  test('an expired token is dropped; the widget refreshes it by itself', () {
    final c =
        TurnstileController()
          ..handleMessage('{"type":"token","token":"tok-1"}')
          ..handleMessage('{"type":"expired"}');

    expect(c.token, isNull);
    expect(c.ready, isFalse);
  });

  test('a check that cannot run lets the server decide', () {
    final errored =
        TurnstileController()
          ..handleMessage('{"type":"error","code":"script"}');
    final unreachable = TurnstileController()..markFailed();

    expect(errored.ready, isTrue);
    expect(errored.token, isNull);
    expect(unreachable.ready, isTrue);
  });

  test('a retry after a failure loads the page again and waits for it', () {
    final reloads = <bool>[];
    final c =
        TurnstileController()
          ..attach(({required reload}) => reloads.add(reload))
          ..handleMessage('{"type":"interactive","on":true}')
          ..markFailed();
    addTearDown(c.dispose);

    c.reset();
    expect(reloads, [true]);
    expect(c.ready, isFalse);
    expect(c.interactive, isFalse);

    c
      ..handleMessage('{"type":"token","token":"tok-1"}')
      ..reset();
    expect(reloads, [true, false]);
  });

  testWidgets('a check that never answers stops holding the form', (
    tester,
  ) async {
    final c = TurnstileController()..attach(({required reload}) {});
    addTearDown(c.dispose);

    await tester.pump(TurnstileController.answerDeadline);
    expect(c.failed, isTrue);
    expect(c.ready, isTrue);

    c.handleMessage('{"type":"token","token":"late"}');
    expect(c.failed, isFalse);
    expect(c.token, 'late');
  });

  test('a checkbox that shows up late holds the send again', () {
    final c =
        TurnstileController()
          ..markFailed()
          ..handleMessage('{"type":"interactive","on":true}');
    addTearDown(c.dispose);

    expect(c.ready, isFalse);
  });

  test('a replaced view cannot disconnect the one that took over', () {
    var reloads = 0;
    void first({required bool reload}) {}
    void second({required bool reload}) => reloads++;
    final c =
        TurnstileController()
          ..attach(first)
          ..attach(second)
          ..detach(first)
          ..markFailed()
          ..reset();
    addTearDown(c.dispose);

    expect(reloads, 1);
  });

  testWidgets('a retry after the checkbox has its own deadline', (
    tester,
  ) async {
    final c =
        TurnstileController()
          ..attach(({required reload}) {})
          ..handleMessage('{"type":"interactive","on":true}')
          ..handleMessage('{"type":"token","token":"tok-1"}')
          ..reset();
    addTearDown(c.dispose);

    await tester.pump(TurnstileController.answerDeadline);
    expect(c.ready, isTrue);
  });

  testWidgets('a new view does not inherit the old one\'s checkbox', (
    tester,
  ) async {
    final c =
        TurnstileController()
          ..attach(({required reload}) {})
          ..handleMessage('{"type":"interactive","on":true}')
          ..attach(({required reload}) {});
    addTearDown(c.dispose);

    await tester.pump(TurnstileController.answerDeadline);
    expect(c.ready, isTrue);
  });

  testWidgets('a person gets as long as they need at the checkbox', (
    tester,
  ) async {
    final c =
        TurnstileController()
          ..attach(({required reload}) {})
          ..handleMessage('{"type":"interactive","on":true}');
    addTearDown(c.dispose);

    await tester.pump(TurnstileController.answerDeadline * 2);
    expect(c.failed, isFalse);
  });

  test('a server with no site key turns the check off', () {
    final c = TurnstileController()..handleMessage('{"type":"disabled"}');

    expect(c.required, isFalse);
    expect(c.ready, isTrue);
  });

  test('tracks when Cloudflare shows its checkbox', () {
    final c =
        TurnstileController()
          ..handleMessage('{"type":"interactive","on":true}');
    expect(c.interactive, isTrue);

    c.handleMessage('{"type":"interactive","on":false}');
    expect(c.interactive, isFalse);
  });

  test('ignores junk and unknown messages', () {
    final c = TurnstileController();
    var notified = 0;
    c.addListener(() => notified++);

    c
      ..handleMessage('not json')
      ..handleMessage('[1,2]')
      ..handleMessage('{"type":"token","token":""}')
      ..handleMessage('{"type":"mystery"}');

    expect(notified, 0);
    expect(c.token, isNull);
  });

  test('disabled in tests: never required', () {
    expect(TurnstileController(enabled: false).ready, isTrue);
  });

  test(
    'an HTTP error on our page ends the check; one in the widget does not',
    () {
      final page = Uri.parse('https://kallo.fit/auth/turnstile?lang=en');

      // A 403/503 error document never posts a token.
      expect(
        httpErrorEndsTurnstileCheck(
          Uri.parse('https://kallo.fit/auth/turnstile?lang=en&theme=dark'),
          page,
        ),
        isTrue,
      );
      expect(httpErrorEndsTurnstileCheck(null, page), isTrue);
      expect(
        httpErrorEndsTurnstileCheck(
          Uri.parse('https://challenges.cloudflare.com/cdn-cgi/challenge'),
          page,
        ),
        isFalse,
      );
    },
  );

  test('a load the app itself replaced is not a failed check', () {
    WebResourceError error(int code, {bool mainFrame = true}) =>
        WebResourceError(
          errorCode: code,
          description: '',
          isForMainFrame: mainFrame,
        );

    expect(loadErrorEndsTurnstileCheck(error(-999)), isFalse);
    expect(loadErrorEndsTurnstileCheck(error(-1009)), isTrue);
    expect(
      loadErrorEndsTurnstileCheck(error(-1009, mainFrame: false)),
      isFalse,
    );
  });
}
