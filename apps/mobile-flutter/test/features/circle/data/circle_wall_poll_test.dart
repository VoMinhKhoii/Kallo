import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../circle_feed_test_support.dart';

final _account = StateProvider<String?>((ref) => 'a');

Map<String, dynamic> _wall(String shareId) => {
  'feed': [entryJson(shareId)],
};

const _turn = Duration(milliseconds: 1);

ApiError _outage() => ApiError('UPSTREAM', 503, true, 'HTTP 503');

void main() {
  late FakeApiClient api;
  late ProviderContainer container;
  late ProviderSubscription<Object?> watching;

  void open(RequestHandler handler) {
    api = FakeApiClient(handler);
    container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        signedInUserIdProvider.overrideWith((ref) => ref.watch(_account)),
      ],
    );
    addTearDown(container.dispose);
    watching = container.listen(circleFeedProvider, (_, __) {});
  }

  String? shown() =>
      container
          .read(circleFeedProvider)
          .valueOrNull
          ?.map((entry) => entry.meal.shareId)
          .join();

  testWidgets('leaving stops the poll at once', (tester) async {
    open((_) => _wall('one'));
    await tester.pump();
    expect(shown(), 'one');

    watching.close();
    await tester.pump(_turn);
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(1));
  });

  testWidgets('a wall recovered by a retry also stops at once', (tester) async {
    open((_) => throw ApiError('UNKNOWN', 500, false, 'HTTP 500'));
    await tester.pump();
    expect(container.read(circleFeedProvider).hasError, isTrue);
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(1));

    api.handler = (_) => _wall('back');
    container.invalidate(circleFeedProvider);
    await tester.pump(_turn);
    await tester.pump(_turn);
    expect(shown(), 'back');

    container.dispose();
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(2));
  });

  testWidgets('a read that fails after leaving is not repeated', (
    tester,
  ) async {
    final answer = Completer<Object?>();
    open((_) => answer.future);
    await tester.pump();
    expect(api.requests, hasLength(1));

    container.dispose();
    answer.completeError(_outage());
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(1));
  });

  testWidgets('polls one read at a time', (tester) async {
    open((_) => _wall('one'));
    await tester.pump();

    final slow = Completer<Object?>();
    api.handler = (_) => slow.future;
    await tester.pump(kCirclePollInterval);
    expect(api.requests, hasLength(2));
    await tester.pump(const Duration(seconds: 10));
    expect(api.requests, hasLength(2));
    slow.complete(_wall('two'));
    await tester.pump();
    expect(shown(), 'two');

    await tester.pump(kCirclePollInterval - const Duration(seconds: 1));
    expect(api.requests, hasLength(2));
    await tester.pump(const Duration(seconds: 1));
    expect(api.requests, hasLength(3));
    container.dispose();
  });

  testWidgets('skips reads in the background and resumes after', (
    tester,
  ) async {
    addTearDown(
      () => tester.binding.handleAppLifecycleStateChanged(
        AppLifecycleState.resumed,
      ),
    );
    open((_) => _wall('one'));
    await tester.pump();

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    await tester.pump(kCirclePollInterval);
    await tester.pump(kCirclePollInterval);
    expect(api.requests, hasLength(1));

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump(kCirclePollInterval);
    expect(api.requests, hasLength(2));
    container.dispose();
  });

  testWidgets('an outage keeps the wall and the poll', (tester) async {
    open((_) => _wall('one'));
    await tester.pump();

    api.handler = (_) => throw _outage();
    await tester.pump(kCirclePollInterval);
    await tester.pump();
    expect(container.read(circleFeedProvider).hasError, isFalse);
    expect(shown(), 'one');

    api.handler = (_) => _wall('two');
    await tester.pump(kCirclePollInterval);
    await tester.pump();
    expect(shown(), 'two');
    container.dispose();
  });

  testWidgets('a refused poll surfaces and ends the poll', (tester) async {
    open((_) => _wall('one'));
    await tester.pump();

    api.handler = (_) => throw ApiError('DENIED', 401, false, 'no');
    await tester.pump(kCirclePollInterval);
    await tester.pump();
    expect(container.read(circleFeedProvider).hasError, isTrue);
    final refused = api.requests.length;
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(refused));
    container.dispose();
  });

  testWidgets('a late answer never reaches the next account', (tester) async {
    final slow = Completer<Object?>();
    open((_) => slow.future);
    await tester.pump();

    api.handler = (_) => _wall('theirs');
    container.read(_account.notifier).state = 'b';
    await tester.pump(_turn);
    await tester.pump(_turn);
    slow.complete(_wall('mine'));
    await tester.pump(_turn);

    expect(shown(), 'theirs');
    expect(api.requests, hasLength(2));
    container.dispose();
  });

  testWidgets('signing out ends the poll', (tester) async {
    open((_) => _wall('one'));
    await tester.pump();

    container.read(_account.notifier).state = null;
    await tester.pump(_turn);
    await tester.pump(kCirclePollInterval * 2);
    expect(api.requests, hasLength(1));
    expect(container.read(circleFeedProvider).hasError, isTrue);
    container.dispose();
  });
}
