import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/data/share_entry_provider.dart';
import 'package:kallo_mobile/features/circle/screens/circle_thread_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  final field = find.byKey(const Key('reply-composer'));
  final gone = find.text("This post isn't here any more");
  const draft = 'How long do you soak the oats?';

  late List<Map<String, dynamic>> feed;
  late Object? Function() share;

  FakeApiClient api() => FakeApiClient((request) {
    if (request.path == '/api/v1/groups/friends/feed') {
      return pageJson(feed, null);
    }
    if (request.path == sharePath('s1')) return share();
    return readMarker(request);
  });

  setUp(() {
    feed = [];
    share = () => shareJson(entryJson('s1'));
  });

  ProviderContainer container(WidgetTester tester) => ProviderScope.containerOf(
    tester.element(find.byType(CircleThreadScreen)),
  );

  Future<void> refetch(WidgetTester tester) async {
    container(tester).invalidate(sharedMealEntryProvider('s1'));
    await tester.pumpAndSettle();
  }

  Future<void> openWithDraft(WidgetTester tester) async {
    await pumpCircleScreen(
      tester,
      const CircleThreadScreen(shareId: 's1'),
      api: api(),
    );
    await tester.enterText(field, draft);
    await tester.pumpAndSettle();
  }

  String text(WidgetTester tester) =>
      tester.widget<TextField>(field).controller!.text;

  testWidgets('a failed refresh keeps the thread and the draft', (
    tester,
  ) async {
    await openWithDraft(tester);
    share = () => throw ApiError('UNAVAILABLE', 503, false, 'down');
    await refetch(tester);
    expect(text(tester), draft);
    expect(find.byType(CircleErrorCard), findsNothing);
    expect(gone, findsNothing);
  });

  for (final status in [403, 404]) {
    testWidgets('a $status after loading hides the post and composer', (
      tester,
    ) async {
      await openWithDraft(tester);
      share = () => throw ApiError('DENIED', status, false, 'no');
      await refetch(tester);
      expect(gone, findsOneWidget);
      expect(field, findsNothing);
      expect(find.text('Bún chả Hà Nội'), findsNothing);
    });
  }

  testWidgets('a 401 after loading shows the illustrated failure', (
    tester,
  ) async {
    await openWithDraft(tester);
    share = () => throw ApiError('NOT_AUTHENTICATED', 401, false, 'no');
    await refetch(tester);
    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(field, findsNothing);
    expect(find.text('Bún chả Hà Nội'), findsNothing);
    share = () => throw ApiError('UNAVAILABLE', 503, false, 'down');
    await refetch(tester);
    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(field, findsNothing);
    expect(find.text('Bún chả Hà Nội'), findsNothing);
    share = () => shareJson(entryJson('s1'));
    await refetch(tester);
    expect(text(tester), isEmpty);
  });

  testWidgets('a denied feed refresh asks the post itself', (tester) async {
    feed = [entryJson('s1')];
    share = () => throw ApiError('NOT_FOUND', 404, false, 'gone');
    await openWithDraft(tester);
    expect(text(tester), draft);

    final api = container(tester).read(apiClientProvider) as FakeApiClient;
    api.handler = (request) {
      if (request.path == '/api/v1/groups/friends/feed') {
        throw ApiError('FORBIDDEN', 403, false, 'no');
      }
      if (request.path == sharePath('s1')) return share();
      return readMarker(request);
    };
    container(tester).invalidate(sharedMealFeedProvider(null));
    await tester.pumpAndSettle();
    expect(gone, findsOneWidget);
    expect(field, findsNothing);
  });

  testWidgets('a cold failure still offers the illustrated retry', (
    tester,
  ) async {
    share = () => throw ApiError('UNAVAILABLE', 503, false, 'down');
    await pumpCircleScreen(
      tester,
      const CircleThreadScreen(shareId: 's1'),
      api: api(),
    );
    expect(find.byType(CircleErrorCard), findsOneWidget);
  });

  testWidgets('another account never inherits the post or the draft', (
    tester,
  ) async {
    final account = StateProvider<String?>((ref) => 'me');
    final client = api();
    await tester.pumpWidget(
      EasyLocalization(
        supportedLocales: const [Locale('en')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: ProviderScope(
          overrides: [
            apiClientProvider.overrideWithValue(client),
            signedInUserIdProvider.overrideWith((ref) => ref.watch(account)),
          ],
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: const CircleThreadScreen(shareId: 's1'),
                ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(field, draft);
    await tester.pumpAndSettle();
    final fetches = client.requests.where((r) => r.path == sharePath('s1'));
    expect(fetches, hasLength(1));

    container(tester).read(account.notifier).state = 'someone-else';
    await tester.pumpAndSettle();
    expect(fetches.length, greaterThan(1));
    expect(text(tester), isEmpty);
  });
}
