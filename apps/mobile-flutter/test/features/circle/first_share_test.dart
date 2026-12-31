import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  Future<FakeApiClient> open(WidgetTester tester, String status) async {
    var shared = false;
    final api = FakeApiClient((request) {
      switch (Uri.parse(request.path).path) {
        case '/api/v1/groups/friends':
          return {
            'circle': [
              {
                'friendshipId': 'f',
                'status': status,
                'profile': {'userId': 'u', 'handle': 'mai'},
              },
            ],
          };
        case '/api/v1/groups/friends/feed':
          return pageJson([if (shared) entryJson('first')], null);
        case '/api/v1/chat-groups':
          return {'groups': <dynamic>[]};
        case '/api/v1/groups/invites':
          return {'invites': <dynamic>[]};
        case '/api/v1/groups/shares':
          shared = true;
          return {'visibility': 'circle', 'shareId': 'first'};
        default:
          return readMarker(request);
      }
    });
    final router = GoRouter(
      initialLocation: '/circle',
      routes: [
        GoRoute(
          path: '/circle',
          builder: (_, __) => const Scaffold(body: CircleScreen()),
        ),
        GoRoute(
          path: '/logging',
          builder:
              (context, _) => Scaffold(
                body: Consumer(
                  builder:
                      (context, ref, _) => TextButton(
                        onPressed: () async {
                          await setMealShareVisibility(
                            ref,
                            mealId: 'm1',
                            visibility: 'circle',
                          );
                          if (context.mounted) context.pop();
                        },
                        child: const Text('Share saved meal'),
                      ),
                ),
              ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      size: const Size(390, 844),
      decodeAssets: true,
      overrides: [
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
      ],
    );
    return api;
  }

  testWidgets('pending invitations still show Add friend', (tester) async {
    await open(tester, 'pending');
    expect(find.text('Open Logging'), findsNothing);
    expect(find.text('Add friend'), findsOneWidget);
  });

  testWidgets('choosing a meal makes no post and sharing refreshes Circle', (
    tester,
  ) async {
    final api = await open(tester, 'accepted');
    expect(find.text('Add friend'), findsNothing);
    expect(find.textContaining('friends and groups.'), findsOneWidget);
    await tester.tap(find.text('Open Logging'));
    await tester.pumpAndSettle();
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);
    await tester.tap(find.text('Share saved meal'));
    await tester.pumpAndSettle();
    expect(api.requests.where((r) => r.method == 'POST').single.body, {
      'mealId': 'm1',
      'visibility': 'circle',
    });
    expect(find.text('Bún chả Hà Nội'), findsOneWidget);
    expect(find.text('Open Logging'), findsNothing);
  });
}
