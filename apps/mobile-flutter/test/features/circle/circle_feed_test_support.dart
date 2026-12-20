import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';

import '../../l10n_test_loader.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

typedef Request = ({String method, String path, Object? body});
typedef RequestHandler = FutureOr<Object?> Function(Request request);

class FakeApiClient extends ApiClient {
  FakeApiClient(this.handler);

  RequestHandler handler;
  final List<Request> requests = [];

  /// Paths exactly as sent. [requests] and [handler] see them without the
  /// feed's `order=eaten` opt-in, so stubs and assertions key on the endpoint
  /// and cursor alone; `circle_feed_providers_test.dart` pins the opt-in here.
  final List<String> sentPaths = [];

  Future<T> _respond<T>(String method, String path, Object? body) async {
    sentPaths.add(path);
    final routed = path
        .replaceFirst('?order=eaten&', '?')
        .replaceFirst('?order=eaten', '');
    final request = (method: method, path: routed, body: body);
    requests.add(request);
    return await handler(request) as T;
  }

  @override
  Future<T> get<T>(String path) => _respond('GET', path, null);

  @override
  Future<T> post<T>(String path, [Object? body]) =>
      _respond('POST', path, body);

  @override
  Future<T> patch<T>(String path, [Object? body]) =>
      _respond('PATCH', path, body);

  @override
  Future<T> delete<T>(String path, [Object? body]) =>
      _respond('DELETE', path, body);
}

/// Pure-Dart WidgetRef adapter so mutation helpers can be exercised with a
/// ProviderContainer and no widget/l10n harness.
class ContainerWidgetRef implements WidgetRef {
  ContainerWidgetRef(this.container);

  final ProviderContainer container;

  @override
  BuildContext get context => throw UnsupportedError('No BuildContext');

  @override
  bool exists(ProviderBase<Object?> provider) => container.exists(provider);

  @override
  void invalidate(ProviderOrFamily provider) => container.invalidate(provider);

  @override
  T read<T>(ProviderListenable<T> provider) => container.read(provider);

  @override
  T refresh<T>(Refreshable<T> provider) => container.refresh(provider);

  @override
  T watch<T>(ProviderListenable<T> provider) =>
      throw UnsupportedError('watch is not used');

  @override
  void listen<T>(
    ProviderListenable<T> provider,
    void Function(T? previous, T next) listener, {
    void Function(Object error, StackTrace stackTrace)? onError,
  }) => throw UnsupportedError('listen is not used');

  @override
  ProviderSubscription<T> listenManual<T>(
    ProviderListenable<T> provider,
    void Function(T? previous, T next) listener, {
    void Function(Object error, StackTrace stackTrace)? onError,
    bool fireImmediately = false,
  }) => throw UnsupportedError('listenManual is not used');
}

Map<String, dynamic> entryJson(
  String shareId, {
  bool mine = false,
  int count = 2,
  List<Map<String, dynamic>> replies = const [],
  int? repliesTotal,
}) => {
  'friend': {
    'userId': 'friend-$shareId',
    'handle': 'friend_$shareId',
    'displayName': 'Hà',
  },
  'isSelf': false,
  'meal': {
    'mealId': 'meal-$shareId',
    'shareId': shareId,
    'rawInput': 'Bún chả Hà Nội',
    'sharedAt': '2026-07-18T03:04:05.000Z',
  },
  'reactions': {'mine': mine, 'count': count},
  'replies': replies,
  'repliesTotal': repliesTotal ?? replies.length,
};

Map<String, dynamic> replyJson(String id) => {
  'id': id,
  'author': {'userId': 'author-$id', 'handle': 'linh', 'displayName': 'Linh'},
  'isSelf': true,
  'body': 'Ngon quá!',
  'createdAt': '2026-07-18T04:05:06.000Z',
};

/// `GET /api/v1/groups/shares/<id>` — the single-share read the thread page
/// falls back to when its feed cache does not hold the post
/// (`data/share_entry_provider.dart`). A helper rather than a literal so a
/// test asserting that NO fallback fetch happened cannot drift from the
/// provider, and so it can never be confused with the `/shares/reply` and
/// `/shares/reaction` mutations that share its prefix.
String sharePath(String shareId) =>
    '/api/v1/groups/shares/${Uri.encodeComponent(shareId)}';

/// The single-share response envelope: `{ entry }`, one [entryJson].
Map<String, dynamic> shareJson(Map<String, dynamic> entry) => {'entry': entry};

Map<String, dynamic> pageJson(
  List<Map<String, dynamic>> entries,
  String? cursor,
) => {'entries': entries, 'nextCursor': cursor};

Never unexpectedRequest(Request request) =>
    throw ApiError(
      'UNEXPECTED',
      400,
      false,
      '${request.method} ${request.path}',
    );

void holdProvider<T>(
  ProviderContainer container,
  ProviderListenable<T> provider,
) {
  final subscription = container.listen(provider, (_, __) {});
  addTearDown(subscription.close);
}

Future<SharedMealFeedState> mountFeed(
  ProviderContainer container,
  String? scope,
) async {
  final provider = sharedMealFeedProvider(scope);
  holdProvider(container, provider);
  return container.read(provider.future);
}

/// The two reads every Circle screen makes on the side: the friends feed
/// invalidates the read marker on every load, and the thread's composer reads
/// the viewer's own profile for its avatar. A handler that only knows the feed
/// path makes both retry and pollute the request log. Answer them and move on.
Object? readMarker(Request request) => switch (request.path) {
  '/api/v1/groups/friends/read-marker' => {
    'lastReadAt': '2026-07-18T00:00:00.000Z',
  },
  '/api/v1/groups/profile' => {
    'profile': {'userId': 'me', 'handle': 'khoa', 'displayName': 'Khoa'},
  },
  _ => unexpectedRequest(request),
};

/// The one app tree these tests mount: the l10n the strings come from, and a
/// [ProviderScope] over it. [app] builds the [MaterialApp] under a [Builder],
/// because the localization delegates are read off the context.
///
/// [size] fixes the test view (at devicePixelRatio 1) for a layout assertion
/// and resets it afterwards; [decodeAssets] spends real time so the
/// illustrations, which decode off the main isolate, reach their true height
/// before anything is measured; [settle] is off for a surface that animates
/// forever (a shimmer) and would time out `pumpAndSettle`.
Future<void> _pumpApp(
  WidgetTester tester, {
  required List<Override> overrides,
  required Widget Function(BuildContext context) app,
  Size? size,
  bool settle = true,
  bool decodeAssets = false,
  Locale locale = const Locale('en'),
}) async {
  if (size != null) {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = size;
    addTearDown(tester.view.reset);
  }
  await tester.pumpWidget(
    EasyLocalization(
      supportedLocales: [locale],
      path: 'assets/l10n',
      fallbackLocale: locale,
      assetLoader: const FsL10nLoader(),
      child: ProviderScope(overrides: overrides, child: Builder(builder: app)),
    ),
  );
  if (decodeAssets) {
    await tester.runAsync(() async {
      await Future<void>.delayed(const Duration(milliseconds: 100));
    });
  }
  if (settle) {
    await tester.pumpAndSettle();
  } else {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

/// Mounts [child] as a screen under the app's l10n and a [ProviderScope]
/// answering with [api] (plus any extra [overrides]), and settles it.
///
/// [expand] hands [child] the TIGHT, page-sized box the real page gives it (a
/// `Scaffold` body under a `SizedBox.expand`); a bare `home` is loose, and a
/// state measured there would shrink-wrap and hide the layout under test. See
/// [_pumpApp] for [size], [settle] and [decodeAssets].
Future<void> pumpCircleScreen(
  WidgetTester tester,
  Widget child, {
  FakeApiClient? api,
  List<Override> overrides = const [],
  Size? size,
  bool expand = false,
  bool settle = true,
  bool decodeAssets = false,
}) => _pumpApp(
  tester,
  overrides: [
    if (api != null) apiClientProvider.overrideWithValue(api),
    _signedInAsViewer,
    ...overrides,
  ],
  size: size,
  settle: settle,
  decodeAssets: decodeAssets,
  app:
      (context) => MaterialApp(
        localizationsDelegates: context.localizationDelegates,
        supportedLocales: context.supportedLocales,
        locale: context.locale,
        home: expand ? Scaffold(body: SizedBox.expand(child: child)) : child,
      ),
);

/// The same tree driven by a real [router] instead of a `home` — for a test
/// whose subject is where a tap LANDS, which only a router can answer.
Future<void> pumpCircleRouter(
  WidgetTester tester,
  GoRouter router, {
  FakeApiClient? api,
  List<Override> overrides = const [],
  Size? size,
  bool decodeAssets = false,
  Locale locale = const Locale('en'),
}) => _pumpApp(
  tester,
  size: size,
  decodeAssets: decodeAssets,
  locale: locale,
  overrides: [
    if (api != null) apiClientProvider.overrideWithValue(api),
    _signedInAsViewer,
    ...overrides,
  ],
  app:
      (context) => MaterialApp.router(
        localizationsDelegates: context.localizationDelegates,
        supportedLocales: context.supportedLocales,
        locale: context.locale,
        routerConfig: router,
      ),
);

ProviderContainer makeContainer(FakeApiClient api) {
  final container = ProviderContainer(
    overrides: [apiClientProvider.overrideWithValue(api), _signedInAsViewer],
  );
  addTearDown(container.dispose);
  return container;
}

/// The viewer the fixtures answer for (`/api/v1/groups/profile` is `me`). The
/// viewer's own profile only loads while someone is signed in, so a circle
/// screen without this would render its avatars as if signed out.
final _signedInAsViewer = signedInUserIdProvider.overrideWithValue('me');
