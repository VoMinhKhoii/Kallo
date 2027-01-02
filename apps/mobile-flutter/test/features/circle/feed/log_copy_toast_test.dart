import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/feed_entry.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';

import '../../../l10n_test_loader.dart';
import '../../logging/actions/hold_to_open_menu.dart';
import '../circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  Future<void> logCopy(WidgetTester tester, String? loggedAt) async {
    final api = FakeApiClient((request) {
      if (request.path == '/api/v1/groups/shares/log') {
        return {
          'meal': {'id': 'copy', if (loggedAt != null) 'loggedAt': loggedAt},
        };
      }
      return readMarker(request);
    });
    await pumpCircleScreen(
      tester,
      Scaffold(
        body: FeedEntry(
          entry: CircleFeedEntry.fromJson(entryJson('s1')),
          onOpen: () {},
          onReply: () {},
        ),
      ),
      api: api,
      overrides: [
        premiumLockProvider(PremiumFeature.copySplit).overrideWithValue(false),
        profileProvider.overrideWith((_) async => const ProfileRow({})),
      ],
    );
    await holdToOpenMenu(tester, find.byType(FeedEntry));
    await tester.tap(find.text('Log this too'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
  }

  Future<void> settle(WidgetTester tester) async {
    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
  }

  testWidgets('a copy that lands today keeps the today wording', (
    tester,
  ) async {
    await logCopy(tester, DateTime.now().toUtc().toIso8601String());
    expect(find.text("Added to today's diary"), findsOneWidget);
    await settle(tester);
  });

  testWidgets('a copy that lands on another day names that day', (
    tester,
  ) async {
    await logCopy(tester, DateTime(2025, 12, 14, 12).toUtc().toIso8601String());
    expect(find.text('Added to Dec 14, 2025'), findsOneWidget);
    expect(find.text("Added to today's diary"), findsNothing);
    await settle(tester);
  });

  testWidgets('no saved time keeps the today wording', (tester) async {
    await logCopy(tester, null);
    expect(find.text("Added to today's diary"), findsOneWidget);
    await settle(tester);
  });

  testWidgets('a locked copy shows no chip and still opens the paywall', (
    tester,
  ) async {
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder:
              (_, __) => Scaffold(
                body: FeedEntry(
                  entry: CircleFeedEntry.fromJson(entryJson('s1')),
                  onOpen: () {},
                  onReply: () {},
                ),
              ),
        ),
        GoRoute(
          path: '/paywall',
          builder: (_, __) => const Scaffold(body: Text('paywall page')),
        ),
      ],
    );
    addTearDown(router.dispose);
    final api = FakeApiClient(readMarker);
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      overrides: [
        premiumLockProvider(PremiumFeature.copySplit).overrideWithValue(true),
      ],
    );

    expect(find.byType(PremiumChip), findsNothing);
    await holdToOpenMenu(tester, find.byType(FeedEntry));
    await tester.tap(find.text('Log this too'));
    await tester.pumpAndSettle();
    expect(find.text('paywall page'), findsOneWidget);
    expect(
      api.requests.where((r) => r.path == '/api/v1/groups/shares/log'),
      isEmpty,
    );
  });
}
