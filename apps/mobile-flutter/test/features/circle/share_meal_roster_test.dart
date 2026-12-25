import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/share/add_friend_row.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_body.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_footer.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_meter.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_request.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_sheet.dart';
import 'package:kallo_mobile/features/circle/widgets/share/share_meal_states.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

const _names = {'u1': 'Minh Anh', 'u2': 'Jordan', 'u3': 'Hannah'};

Map<String, dynamic> _member(String id) => {
  'friendshipId': 'f-$id',
  'status': 'accepted',
  'profile': {'userId': id, 'handle': id, 'displayName': _names[id]},
};

class _Roster {
  List<String> ids = ['u1', 'u2', 'u3'];
  Object? failure;
  Completer<void>? gate;
  int fetches = 0;

  Future<Object?> handle(Request request) async {
    if (request.path != '/api/v1/groups/friends') return <String, dynamic>{};
    fetches++;
    await gate?.future;
    if (failure != null) throw failure!;
    return {'circle': ids.map(_member).toList()};
  }
}

class _Host {
  ShareMealRequest? sent;
  bool closed = false;
}

Future<(_Roster, _Host)> _pumpSheet(WidgetTester tester) async {
  final roster = _Roster();
  final host = _Host();
  await pumpCircleScreen(
    tester,
    Scaffold(
      body: Builder(
        builder:
            (context) => Center(
              child: TextButton(
                onPressed: () async {
                  host.sent = await Navigator.of(context).push(
                    MaterialPageRoute<ShareMealRequest>(
                      builder:
                          (_) => Scaffold(
                            body: Align(
                              alignment: Alignment.bottomCenter,
                              child: ShareMealSheet(
                                meal: const PersistedMeal(
                                  id: 'm1',
                                  rawInput: 'Chicken rice bowl',
                                  loggedAt: '2026-11-08T11:23:00Z',
                                  nutrition: MealNutrition(caloriesKcal: 680),
                                  mealItemGroups: [],
                                  entryMode: 'precise',
                                ),
                                onAddFriends: () {},
                              ),
                            ),
                          ),
                    ),
                  );
                  host.closed = true;
                },
                child: const Text('open'),
              ),
            ),
      ),
    ),
    api: FakeApiClient(roster.handle),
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
  return (roster, host);
}

Future<void> _seat(WidgetTester tester, String name) async {
  await tester.tap(find.widgetWithText(AddFriendRow, name));
  await tester.pumpAndSettle();
}

Future<void> _refetch(WidgetTester tester) async {
  ProviderScope.containerOf(
    tester.element(find.byType(ShareMealSheet)),
  ).invalidate(circleFriendsProvider);
  await tester.pump();
  await tester.pump();
}

List<int> _parts(WidgetTester tester) =>
    tester.widget<ShareMealMeter>(find.byType(ShareMealMeter)).parts;

ShareMealFooter _footer(WidgetTester tester) =>
    tester.widget<ShareMealFooter>(find.byType(ShareMealFooter));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets(
    'a failed refresh keeps the split, centres a retry and gates Share',
    (tester) async {
      final (roster, host) = await _pumpSheet(tester);
      await _seat(tester, 'Minh Anh');
      await _seat(tester, 'Jordan');
      final parts = _parts(tester);
      expect(_footer(tester).canSubmit, isTrue);

      roster.failure = ApiError('INTERNAL', 500, false, 'down');
      await _refetch(tester);
      await tester.pumpAndSettle();

      expect(find.text('Couldn’t check your friends.'), findsOneWidget);
      expect(find.byType(ShareMealErrorState), findsNothing);
      expect(find.byType(AddFriendRow), findsNothing);
      expect(_parts(tester), parts);
      expect(
        tester.widget<ShareMealBody>(find.byType(ShareMealBody)).mode,
        'split',
      );
      expect(_footer(tester).canSubmit, isFalse);

      _footer(tester).onSubmit();
      await tester.pumpAndSettle();
      expect(host.closed, isFalse);

      roster
        ..failure = null
        ..gate = Completer<void>();
      final before = roster.fetches;
      await tester.tap(find.text('Try again'));
      await tester.pump();
      expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
      await tester.tap(find.text('Try again'), warnIfMissed: false);
      await tester.pump();
      expect(roster.fetches, before + 1);
      expect(_footer(tester).canSubmit, isFalse);

      roster.gate!.complete();
      await tester.pumpAndSettle();
      expect(find.text('Couldn’t check your friends.'), findsNothing);
      expect(find.widgetWithText(AddFriendRow, 'Hannah'), findsOneWidget);
      expect(_parts(tester), parts);
      expect(_footer(tester).canSubmit, isTrue);
    },
  );

  testWidgets('without a draft a failure keeps the illustrated error', (
    tester,
  ) async {
    final (roster, _) = await _pumpSheet(tester);
    roster.failure = ApiError('INTERNAL', 500, false, 'down');
    await _refetch(tester);
    await tester.pumpAndSettle();

    expect(find.byType(ShareMealErrorState), findsOneWidget);
    expect(find.text('Couldn’t check your friends.'), findsNothing);
  });

  testWidgets('losing access clears the draft instead of keeping it', (
    tester,
  ) async {
    final (roster, _) = await _pumpSheet(tester);
    await _seat(tester, 'Minh Anh');

    roster.failure = ApiError('FORBIDDEN', 403, false, 'gone');
    await _refetch(tester);
    await tester.pumpAndSettle();

    expect(find.byType(ShareMealErrorState), findsOneWidget);
    expect(find.byType(ShareMealMeter), findsNothing);
    expect(find.text('Minh Anh'), findsNothing);
    expect(_footer(tester).seatedCount, 0);
  });

  testWidgets('a friend who left is named and must be removed before sharing', (
    tester,
  ) async {
    final (roster, host) = await _pumpSheet(tester);
    await _seat(tester, 'Minh Anh');
    await _seat(tester, 'Jordan');
    final parts = _parts(tester);

    roster.ids = ['u2', 'u3'];
    await _refetch(tester);
    await tester.pumpAndSettle();

    const notice =
        'Minh Anh is no longer in your circle. Remove them to share.';
    expect(find.text(notice), findsOneWidget);
    expect(_parts(tester), parts);
    expect(_footer(tester).seatedCount, 2);
    expect(_footer(tester).canSubmit, isFalse);
    _footer(tester).onSubmit();
    await tester.pumpAndSettle();
    expect(host.closed, isFalse);

    tester.widget<ShareMealMeter>(find.byType(ShareMealMeter)).onRemove(1);
    await tester.pumpAndSettle();

    expect(find.text(notice), findsNothing);
    expect(_footer(tester).seatedCount, 1);
    expect(_footer(tester).canSubmit, isTrue);

    _footer(tester).onSubmit();
    await tester.pumpAndSettle();
    expect(host.sent!.friendUserIds, ['u2']);
  });

  testWidgets('an empty roster keeps the pins until the sender removes them', (
    tester,
  ) async {
    final (roster, _) = await _pumpSheet(tester);
    await _seat(tester, 'Minh Anh');

    roster.ids = [];
    await _refetch(tester);
    await tester.pumpAndSettle();

    expect(find.byType(ShareMealMeter), findsOneWidget);
    expect(find.byType(ShareMealEmptyState), findsNothing);
    expect(
      find.text('Minh Anh is no longer in your circle. Remove them to share.'),
      findsOneWidget,
    );
    expect(_footer(tester).canSubmit, isFalse);

    tester.widget<ShareMealMeter>(find.byType(ShareMealMeter)).onRemove(1);
    await tester.pumpAndSettle();
    expect(find.byType(ShareMealEmptyState), findsOneWidget);
  });
}
