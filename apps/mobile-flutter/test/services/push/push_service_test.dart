import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';
import 'package:kallo_mobile/services/push/push_service.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

typedef Request = ({String method, String path, Object? body});

/// Records every call instead of hitting the network. Mirrors the fake the
/// circle suites use, kept local so this suite owns its own contract.
class FakeApiClient extends ApiClient {
  FakeApiClient({this.fail = false});

  final List<Request> requests = [];
  bool fail;

  /// Fails only the release, so a test can register successfully and then
  /// watch sign-out lose the DELETE to the network.
  bool failDelete = false;

  /// When set, every POST waits on it before completing — models a slow
  /// registration racing a sign-out. Requests are recorded on completion so
  /// their order reflects what the server actually saw.
  Completer<void>? holdPost;
  Completer<void>? holdDelete;

  Future<T> _record<T>(String method, String path, Object? body) async {
    if (method == 'POST' && holdPost != null) await holdPost!.future;
    if (method == 'DELETE' && holdDelete != null) await holdDelete!.future;
    requests.add((method: method, path: path, body: body));
    if (fail || (failDelete && method == 'DELETE')) {
      throw ApiError('BOOM', 500, true, 'nope');
    }
    return null as T;
  }

  @override
  Future<T> post<T>(String path, [Object? body]) => _record('POST', path, body);

  @override
  Future<T> delete<T>(String path, [Object? body]) =>
      _record('DELETE', path, body);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const codec = StandardMethodCodec();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;

  late List<MethodCall> nativeCalls;
  late bool granted;
  String? timeZone;
  Map<String, Object?>? initialTap;

  /// Native → Dart, the way `AppDelegate` invokes it.
  Future<void> fromNative(String method, Object? arguments) {
    final completer = Completer<void>();
    messenger.handlePlatformMessage(
      kPushMethodChannel.name,
      codec.encodeMethodCall(MethodCall(method, arguments)),
      (_) => completer.complete(),
    );
    return completer.future;
  }

  setUp(() {
    nativeCalls = [];
    granted = true;
    timeZone = null;
    initialTap = null;
    messenger.setMockMethodCallHandler(kPushMethodChannel, (call) async {
      nativeCalls.add(call);
      return switch (call.method) {
        'registerForPush' => granted,
        'registerIfAuthorized' => granted,
        'getTimeZone' => timeZone,
        'takeClosedDays' => ['2026-11-04'],
        'getInitialTap' => initialTap,
        _ => null,
      };
    });
  });

  tearDown(() {
    debugDefaultTargetPlatformOverride = null;
    messenger.setMockMethodCallHandler(kPushMethodChannel, null);
  });

  test('registers with iOS and posts the token iOS hands back', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    final api = FakeApiClient();
    final service = PushService(api);

    await service.registerForPush();
    // Sign-in and app start never show the permission prompt: that waits
    // for the first logged meal (`askPermission`).
    expect(nativeCalls.map((c) => c.method), contains('registerIfAuthorized'));
    expect(
      nativeCalls.map((c) => c.method),
      isNot(contains('registerForPush')),
    );
    expect(api.requests, isEmpty, reason: 'no token yet');

    await fromNative('onToken', 'deadbeef');
    await pumpEventQueue();

    expect(api.requests.single.method, 'POST');
    expect(api.requests.single.path, '/api/v1/notifications/push-tokens');
    expect(api.requests.single.body, {'token': 'deadbeef', 'platform': 'ios'});
    expect(service.token, 'deadbeef');
  });

  test('Kallo Beta never registers, prompts or posts a token', () async {
    final api = FakeApiClient();
    final service = PushService(api, enabled: false);

    await service.registerForPush();
    await service.askPermission();
    await service.checkIn();
    await service.unregister();

    expect(nativeCalls, isEmpty);
    expect(api.requests, isEmpty);
  });

  test('an Android device registers its token as android', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    timeZone = 'Asia/Ho_Chi_Minh';
    final api = FakeApiClient();
    final service = PushService(api);

    await service.registerForPush();
    await fromNative('onToken', 'fcm:APA91b_token-1');
    await pumpEventQueue();

    expect(api.requests.single.body, {
      'token': 'fcm:APA91b_token-1',
      'platform': 'android',
      'timeZone': 'Asia/Ho_Chi_Minh',
    });
  });

  test('re-posts whenever iOS rotates the token', () async {
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();

    await fromNative('onToken', 'aaaa');
    await fromNative('onToken', 'bbbb');
    await pumpEventQueue();

    expect(api.requests.map((r) => (r.body! as Map)['token']), [
      'aaaa',
      'bbbb',
    ]);
  });

  test('a second sign-in re-posts the cached token immediately', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();
    await fromNative('onToken', 'cafe');
    await pumpEventQueue();

    await service.registerForPush();
    await pumpEventQueue();

    expect(api.requests.length, 2);
    expect(api.requests.last.body, {'token': 'cafe', 'platform': 'ios'});
  });

  test('unregister deletes the token, and is a no-op without one', () async {
    final api = FakeApiClient();
    final service = PushService(api);

    await service.unregister();
    expect(api.requests, isEmpty);

    await service.registerForPush();
    await fromNative('onToken', 'feed');
    await pumpEventQueue();
    api.requests.clear();

    await service.unregister();
    expect(api.requests.single.method, 'DELETE');
    expect(api.requests.single.path, '/api/v1/notifications/push-tokens');
    expect(api.requests.single.body, {'token': 'feed'});
  });

  test(
    'sign-out waits for an in-flight registration, then deletes last',
    () async {
      final api = FakeApiClient();
      final service = PushService(api);
      await service.registerForPush();

      api.holdPost = Completer<void>();
      await fromNative('onToken', 'feed');
      // The POST is now in flight; sign-out must not let it land after DELETE
      // and resurrect the token for the signed-out account.
      final signOut = service.unregister();
      await pumpEventQueue();
      expect(api.requests, isEmpty);

      api.holdPost!.complete();
      await signOut;

      expect(api.requests.map((r) => r.method).toList(), ['POST', 'DELETE']);
    },
  );

  test(
    'sign-out waits for EVERY queued registration, not just the last',
    () async {
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      final api = FakeApiClient();
      final service = PushService(api);
      await service.registerForPush();

      api.holdPost = Completer<void>();
      // iOS rotates the token twice before either POST reaches the server.
      await fromNative('onToken', 'first');
      await fromNative('onToken', 'second');
      final signOut = service.unregister();
      await pumpEventQueue();
      expect(api.requests, isEmpty, reason: 'both POSTs are still held');

      api.holdPost!.complete();
      await signOut;

      // The queued second POST starts after sign-out, so it is refused; the
      // first must still land before the DELETE that releases the token.
      expect(api.requests.map((r) => r.method).toList(), ['POST', 'DELETE']);
      expect(api.requests.first.body, {'token': 'first', 'platform': 'ios'});
      // 'second' never reached the server, so deleting it would match no row
      // and leave 'first' registered for the signed-out account.
      expect(api.requests.last.body, {'token': 'first'});
    },
  );

  testWidgets('a stalled DELETE cannot hold sign-out open', (tester) async {
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();
    await fromNative('onToken', 'feed');
    await tester.pump();
    expect(api.requests.single.method, 'POST');
    api.holdDelete = Completer<void>();
    var finished = false;
    final release = service.unregister().then((_) => finished = true);
    await tester.pump();
    expect(finished, isFalse);
    await tester.pump(const Duration(seconds: 4));
    expect(finished, isTrue);
    api.holdDelete!.complete();
    await release;
  });

  test('a lost DELETE is retried by the next sign-out', () async {
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();
    await fromNative('onToken', 'feed');
    await pumpEventQueue();

    api.failDelete = true;
    await service.unregister();
    expect(api.requests.last.method, 'DELETE');
    api.requests.clear();

    // The device is still registered server-side, so the token has to survive
    // for the next attempt rather than being dropped optimistically.
    api.failDelete = false;
    await service.unregister();
    expect(api.requests.single.method, 'DELETE');
    expect(api.requests.single.body, {'token': 'feed'});

    // Once it lands, there is nothing left to release.
    api.requests.clear();
    await service.unregister();
    expect(api.requests, isEmpty);
  });

  for (final lostResponse in [false, true]) {
    testWidgets(
      'restore after a late DELETE on sign-in (lost response: $lostResponse)',
      (tester) async {
        final api = FakeApiClient();
        final service = PushService(api);
        await service.registerForPush();
        await fromNative('onToken', 'feed');
        await tester.pump();
        api.holdDelete = Completer<void>();
        final release = service.unregister();
        await tester.pump();
        await tester.pump(const Duration(seconds: 4));
        await release;
        await service.registerForPush();
        await tester.pump();
        expect(api.requests.map((r) => r.method), ['POST', 'POST']);
        api.failDelete = lostResponse;
        api.holdDelete!.complete();
        await tester.pump();
        expect(api.requests.map((r) => r.method), [
          'POST',
          'POST',
          'DELETE',
          'POST',
        ]);
        expect(api.requests.last.body, {'token': 'feed', 'platform': 'ios'});
      },
      variant: TargetPlatformVariant.only(TargetPlatform.iOS),
    );
  }

  test('a token that arrives after sign-out is not registered', () async {
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();
    await fromNative('onToken', 'feed');
    await pumpEventQueue();
    await service.unregister();
    api.requests.clear();

    await fromNative('onToken', 'rotated-after-signout');
    await pumpEventQueue();

    expect(api.requests, isEmpty);
  });

  test('a failing token API never throws at the caller', () async {
    final api = FakeApiClient(fail: true);
    final service = PushService(api);

    await service.registerForPush();
    await fromNative('onToken', 'beef');
    await pumpEventQueue();
    await expectLater(service.unregister(), completes);

    expect(api.requests.map((r) => r.method), ['POST', 'DELETE']);
  });

  test(
    'sign-out releases an earlier launch’s token after a failed check-in',
    () async {
      final api = FakeApiClient();
      final first = PushService(api);
      await first.registerForPush();
      await fromNative('onToken', 'feed');
      await pumpEventQueue();
      expect(api.requests.single.method, 'POST');

      final restarted = PushService(api);
      api.fail = true;
      await restarted.registerForPush();
      await fromNative('onToken', 'feed');
      await pumpEventQueue();
      expect(api.requests, hasLength(2));
      api.fail = false;
      api.requests.clear();
      await restarted.unregister();

      expect(api.requests.single.method, 'DELETE');
      expect(api.requests.single.body, {'token': 'feed'});
    },
  );

  test(
    'sign-out releases each attempted token once across rotations',
    () async {
      final api = FakeApiClient();
      final service = PushService(api);
      await service.registerForPush();
      for (final token in ['feed', 'feed', 'cafe', 'beef']) {
        api.fail = token == 'beef';
        await fromNative('onToken', token);
        await pumpEventQueue();
      }
      api.fail = false;
      api.requests.clear();
      await service.unregister();
      await service.unregister();

      expect(api.requests.map((r) => r.method), everyElement('DELETE'));
      expect(
        api.requests.map((r) => r.body),
        unorderedEquals([
          {'token': 'feed'},
          {'token': 'cafe'},
          {'token': 'beef'},
        ]),
      );
    },
  );

  test(
    'the prompt is asked for once, after sign-in, and never while signed out',
    () async {
      final service = PushService(FakeApiClient());

      await service.askPermission();
      expect(
        nativeCalls.where((c) => c.method == 'registerForPush'),
        isEmpty,
        reason: 'signed out',
      );

      await service.registerForPush();
      await service.askPermission();
      await service.askPermission();
      expect(nativeCalls.where((c) => c.method == 'registerForPush').length, 1);
    },
  );

  test(
    'every registration carries the device time zone when iOS reports one',
    () async {
      debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
      timeZone = 'Asia/Ho_Chi_Minh';
      final api = FakeApiClient();
      final service = PushService(api);
      await service.registerForPush();

      await fromNative('onToken', 'beef');
      await pumpEventQueue();

      expect(api.requests.single.body, {
        'token': 'beef',
        'platform': 'ios',
        'timeZone': 'Asia/Ho_Chi_Minh',
      });
    },
  );

  test('a foreground check-in re-posts, spaced five minutes apart', () async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    final api = FakeApiClient();
    final service = PushService(api);
    await service.registerForPush();

    await service.checkIn();
    expect(api.requests, isEmpty, reason: 'no token to post yet');

    await fromNative('onToken', 'abcd');
    await pumpEventQueue();
    expect(api.requests.length, 1);

    await service.checkIn();
    expect(api.requests.length, 1, reason: 'just posted');

    await service.checkIn(now: DateTime.now().add(const Duration(minutes: 6)));
    expect(api.requests.length, 2);
    expect(api.requests.last.body, {'token': 'abcd', 'platform': 'ios'});
  });

  test(
    'a return from the phone settings registers a newly allowed device',
    () async {
      granted = false;
      final service = PushService(FakeApiClient());
      await service.registerForPush();
      nativeCalls.clear();

      await service.checkIn();
      expect(nativeCalls.map((c) => c.method), ['registerIfAuthorized']);

      await service.unregister();
      nativeCalls.clear();
      await service.checkIn();
      expect(nativeCalls, isEmpty, reason: 'signed out');
    },
  );

  test(
    'hands over the days closed from the lock screen, and survives no bridge',
    () async {
      final service = PushService(FakeApiClient());
      expect(await service.takeClosedDays(), ['2026-11-04']);

      messenger.setMockMethodCallHandler(kPushMethodChannel, null);
      expect(await service.takeClosedDays(), isEmpty);
    },
  );

  test('a close that lands while the app runs pings the listener', () async {
    final service = PushService(FakeApiClient());
    var pings = 0;
    service.onDayClosed = () => pings++;
    await service.registerForPush();

    await fromNative('onDayClosed', '2026-11-04');

    expect(pings, 1);
  });

  test('denied authorization is survivable and posts nothing', () async {
    granted = false;
    final api = FakeApiClient();
    final service = PushService(api);

    await expectLater(service.registerForPush(), completes);
    expect(api.requests, isEmpty);
  });

  test('a missing native handler cannot break sign-in', () async {
    messenger.setMockMethodCallHandler(kPushMethodChannel, null);
    final service = PushService(FakeApiClient());
    await expectLater(service.registerForPush(), completes);
    await expectLater(service.deliverInitialTap(), completes);
  });

  test('taps arriving before a handler is set are replayed', () async {
    final service = PushService(FakeApiClient());
    await service.registerForPush();
    await fromNative('onTap', {
      'data': {'type': 'share.reply'},
    });

    final seen = <Map<String, dynamic>>[];
    service.onTap = seen.add;
    expect(seen.single['data'], {'type': 'share.reply'});

    // Delivered once — a later handler swap must not re-fire it.
    final later = <Map<String, dynamic>>[];
    service.onTap = later.add;
    expect(later, isEmpty);
  });

  test('the cold-start tap is drained through getInitialTap', () async {
    initialTap = {
      'data': {'type': 'group.added', 'targetId': 'g1'},
    };
    final service = PushService(FakeApiClient());
    final seen = <Map<String, dynamic>>[];
    service.onTap = seen.add;

    await service.deliverInitialTap();

    expect(nativeCalls.map((c) => c.method), contains('getInitialTap'));
    expect(seen.single['data'], {'type': 'group.added', 'targetId': 'g1'});
  });
}
