import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/invite_card.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/meal_invites.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

const _gone = 'This invite is no longer available.';
const _generic = "That didn't work";

Map<String, dynamic> _invite({String entryMode = 'precise'}) => {
  'id': 'invite-1',
  'mode': 'copy',
  'portionFactor': 1,
  'from': {'userId': 'u1', 'handle': 'mai', 'displayName': 'Mai'},
  'meal': {'rawInput': 'Bún chả', 'caloriesKcal': 600, 'entryMode': entryMode},
};

class _Inbox {
  _Inbox({this.entryMode = 'precise'});

  final String entryMode;
  bool offered = true;
  Object? failure;
  Completer<void>? gate;
  int inboxFetches = 0;
  int responses = 0;

  Future<Object?> handle(Request request) async {
    if (request.method == 'GET' && request.path == '/api/v1/groups/invites') {
      inboxFetches++;
      await gate?.future;
      if (failure != null) throw failure!;
      return {
        'invites': [if (offered) _invite(entryMode: entryMode)],
      };
    }
    if (request.method == 'POST' &&
        request.path.startsWith('/api/v1/groups/invites/')) {
      responses++;
      await gate?.future;
      if (failure != null) throw failure!;
      return {
        'meal': {'loggedAt': ''},
        'loggedAt': '',
      };
    }
    return <String, dynamic>{};
  }
}

Future<void> _pumpInbox(
  WidgetTester tester,
  _Inbox inbox, {
  Map<String, dynamic> profile = const {},
}) async {
  await pumpCircleScreen(
    tester,
    const Scaffold(
      body: SingleChildScrollView(
        child: SizedBox(width: 390, child: MealInvitesSection()),
      ),
    ),
    api: FakeApiClient(inbox.handle),
    overrides: [profileProvider.overrideWith((_) async => ProfileRow(profile))],
  );
}

KalloButton _button(WidgetTester tester, String title) => tester
    .widgetList<KalloButton>(
      find.descendant(
        of: find.byType(InviteCard),
        matching: find.byType(KalloButton),
      ),
    )
    .firstWhere((b) => b.title == title);

Future<void> _confirm(
  WidgetTester tester,
  String action,
  String confirm,
) async {
  await tester.tap(
    find.descendant(of: find.byType(InviteCard), matching: find.text(action)),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text(confirm).last);
  await tester.pump();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('only the pressed action shows progress; both are disabled', (
    tester,
  ) async {
    final inbox = _Inbox();
    await _pumpInbox(tester, inbox);
    inbox.gate = Completer<void>();

    await _confirm(tester, 'Dismiss', 'Dismiss');

    final dismiss = _button(tester, 'Dismiss');
    final accept = _button(tester, 'Accept');
    expect(dismiss.loading, isTrue);
    expect(accept.loading, isFalse);
    expect(accept.disabled, isTrue);

    inbox.offered = false;
    inbox.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.byType(InviteCard), findsNothing);
  });

  for (final (action, confirm, entryMode) in [
    ('Dismiss', 'Dismiss', 'precise'),
    ('Accept', 'Add meal', 'precise'),
    ('Set amounts', 'Open sliders', 'cheat'),
  ]) {
    testWidgets('$action on a vanished invite retires it and says why', (
      tester,
    ) async {
      final inbox = _Inbox(entryMode: entryMode);
      await _pumpInbox(tester, inbox);
      final fetches = inbox.inboxFetches;

      inbox.failure = ApiError('NOT_FOUND', 404, false, 'gone');
      await _confirm(tester, action, confirm);
      inbox
        ..failure = null
        ..offered = false;
      await tester.pumpAndSettle();

      expect(find.text(_gone), findsOneWidget);
      expect(find.text(_generic), findsNothing);
      expect(inbox.inboxFetches, fetches + 1);
      expect(find.byType(InviteCard), findsNothing);
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
    });
  }

  testWidgets('taking a first offer waits for a sharing choice', (
    tester,
  ) async {
    final inbox = _Inbox();
    await _pumpInbox(tester, inbox, profile: {'shouldAskAutoShare': true});

    await _confirm(tester, 'Accept', 'Add meal');
    await tester.pumpAndSettle();

    expect(find.text('Keep meals private'), findsOneWidget);
    expect(inbox.responses, 0);
  });

  testWidgets('a transient failure keeps the offer available', (tester) async {
    final inbox = _Inbox();
    await _pumpInbox(tester, inbox);
    final fetches = inbox.inboxFetches;

    inbox.failure = ApiError('INTERNAL', 500, true, 'down');
    await _confirm(tester, 'Dismiss', 'Dismiss');
    await tester.pumpAndSettle();

    expect(find.text(_generic), findsOneWidget);
    expect(find.text(_gone), findsNothing);
    expect(find.byType(InviteCard), findsOneWidget);
    expect(_button(tester, 'Dismiss').loading, isFalse);
    expect(_button(tester, 'Dismiss').disabled, isFalse);
    expect(_button(tester, 'Accept').disabled, isFalse);
    expect(inbox.inboxFetches, fetches);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
  });

  testWidgets('a missing invite list is not an empty inbox', (tester) async {
    final response = <String, dynamic>{};
    await pumpCircleScreen(
      tester,
      const Scaffold(body: MealInvitesSection()),
      api: FakeApiClient((_) => response),
    );
    expect(find.byType(AdjacentRetry), findsOneWidget);
    expect(find.text(_gone), findsNothing);
    response['invites'] = [];
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.byType(InviteCard), findsNothing);
  });

  testWidgets('a failed inbox load centres one retry that fetches once', (
    tester,
  ) async {
    final inbox = _Inbox()..failure = ApiError('INTERNAL', 500, false, 'down');
    await _pumpInbox(tester, inbox);

    expect(find.textContaining('Couldn’t load meal invites.'), findsOneWidget);
    final fetches = inbox.inboxFetches;

    inbox
      ..failure = null
      ..offered = false
      ..gate = Completer<void>();
    await tester.tap(find.text('Try again'));
    await tester.pump();
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    expect(inbox.inboxFetches, fetches + 1);

    inbox.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.textContaining('Couldn’t load meal invites.'), findsNothing);
    expect(find.text('Try again'), findsNothing);
  });
}
