import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/share/add_friend_row.dart';
import 'package:kallo_mobile/features/circle/widgets/share/show_share_meal_sheet.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/theme/kallo_motion.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

const _meal = PersistedMeal(
  id: 'm1',
  rawInput: 'Chicken rice bowl',
  loggedAt: '2026-11-08T11:23:00Z',
  nutrition: MealNutrition(caloriesKcal: 680),
  mealItemGroups: [],
  entryMode: 'precise',
);

Map<String, dynamic> _member(String id, String name) => {
  'friendshipId': 'f-$id',
  'status': 'accepted',
  'profile': {'userId': id, 'handle': id, 'displayName': name},
};

Future<FakeApiClient> _shareWithTwo(WidgetTester tester, String tab) async {
  final api = FakeApiClient((request) async {
    if (request.path == '/api/v1/groups/friends') {
      return {
        'circle': [_member('u1', 'Minh Anh'), _member('u2', 'Jordan')],
      };
    }
    return <String, dynamic>{};
  });
  await pumpCircleScreen(
    tester,
    Scaffold(
      body: Builder(
        builder:
            (context) => Center(
              child: TextButton(
                onPressed: () => showShareMealSheet(context, _meal),
                child: const Text('open'),
              ),
            ),
      ),
    ),
    api: api,
    overrides: [
      myCircleProfileProvider.overrideWith(
        (ref) async =>
            const CircleProfile(userId: 'me', handle: 'me', displayName: 'Me'),
      ),
    ],
    size: const Size(390, 844),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  await tester.tap(find.text(tab));
  await tester.pumpAndSettle();
  await tester.tap(find.widgetWithText(AddFriendRow, 'Minh Anh'));
  await tester.pumpAndSettle();
  await tester.tap(find.widgetWithText(AddFriendRow, 'Jordan'));
  await tester.pumpAndSettle();
  await tester.tap(find.textContaining('Share with 2 people'));
  await tester.pumpAndSettle();
  return api;
}

Iterable<Request> _shares(FakeApiClient api) =>
    api.requests.where((r) => r.path == '/api/v1/groups/meal-share');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(() async {
    await loadAppFonts();
    await loadIconFonts();
  });

  for (final tab in ['Split it', 'Full portion']) {
    testWidgets('$tab: a pending share reads as in progress, then sends once', (
      tester,
    ) async {
      final api = await _shareWithTwo(tester, tab);

      expect(find.text('Sharing with 2 friends…'), findsOneWidget);
      expect(find.text('Undo'), findsOneWidget);
      expect(find.byIcon(LucideIcons.clock300), findsOneWidget);
      expect(
        tester.widget<TopToastPill>(find.byType(TopToastPill)).variant,
        TopToastVariant.pending,
      );
      expect(_shares(api), isEmpty);

      await tester.pump(KalloMotion.undoWindow);
      await tester.pumpAndSettle();
      expect(_shares(api), hasLength(1));
      expect(find.text('Sharing with 2 friends…'), findsNothing);
    });
  }

  testWidgets('Undo drops the share without sending it', (tester) async {
    final api = await _shareWithTwo(tester, 'Split it');

    await tester.tap(find.text('Undo'));
    await tester.pumpAndSettle();
    await tester.pump(KalloMotion.undoWindow);
    await tester.pumpAndSettle();

    expect(_shares(api), isEmpty);
  });
}
