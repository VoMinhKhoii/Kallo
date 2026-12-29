import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/paywall/data/paywall_controller.dart';
import 'package:kallo_mobile/features/paywall/screens/paywall_screen.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/paywall_consent.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/plan_cta.dart';
import 'package:kallo_mobile/features/paywall/widgets/states/paywall_premium_body.dart';
import 'package:kallo_mobile/features/paywall/widgets/states/paywall_status_face.dart';
import 'package:kallo_mobile/services/billing/activation_pending.dart';
import 'package:kallo_mobile/services/billing/purchases_service.dart';
import 'package:kallo_mobile/shared/data/surface_cast.dart';
import 'package:kallo_mobile/shared/widgets/brand/surface_illustration.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../paywall_test_support.dart';

KalloButton _check(WidgetTester tester) =>
    tester.widget<KalloButton>(find.byKey(PaywallStatusFace.checkKey));

SurfaceIllustration _art(WidgetTester tester) =>
    tester.widget<SurfaceIllustration>(find.byType(SurfaceIllustration));

PaywallState _state(WidgetTester tester) => ProviderScope.containerOf(
  tester.element(find.byType(PaywallScreen)),
).read(paywallControllerProvider);

void _expectStatus(
  WidgetTester tester,
  String key,
  SurfaceKind kind,
  String action,
) {
  expect(find.text(tr('paywall.status.$key.title')), findsOneWidget);
  expect(find.text(tr('paywall.status.$key.body')), findsOneWidget);
  expect(_art(tester).area, SurfaceArea.system);
  expect(_art(tester).kind, kind);
  expect(_check(tester).title, tr(action));
  expect(find.byType(PlanCta), findsNothing);
  expect(find.text(tr('paywall.verifyPending')), findsNothing);
  expect(find.text(tr('paywall.purchaseError')), findsNothing);
}

Future<void> _tapBuy(WidgetTester tester) async {
  await tester.tap(find.byType(PlanCta));
  await paywallFrames(tester);
}

Future<void> _tapCheck(WidgetTester tester) async {
  await tester.tap(find.byKey(PaywallStatusFace.checkKey));
  await paywallFrames(tester);
}

void main() {
  testWidgets('an unconfirmed purchase holds the map until a check says Free', (
    tester,
  ) async {
    final store = FakeActivationPendingStore();
    final api = ScriptedEntitlementsApi();
    final purchases = ScriptedPurchasesService(
      outcomes: const [PurchaseOutcome.unconfirmed],
    );
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );

    await _tapBuy(tester);

    expect(purchases.purchaseCalls, 1);
    expect(store.outcomes[paywallUserId], ActivationOutcome.unconfirmed);
    _expectStatus(
      tester,
      'unconfirmed',
      SurfaceKind.empty,
      'paywall.status.checkPlan',
    );

    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );
    _expectStatus(
      tester,
      'unconfirmed',
      SurfaceKind.empty,
      'paywall.status.checkPlan',
    );

    api.posts.add(entitlementOutage());
    await _tapCheck(tester);
    _expectStatus(
      tester,
      'unconfirmed',
      SurfaceKind.empty,
      'paywall.status.checkPlan',
    );
    expect(find.text(tr('common.error')), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));

    final posts = api.postCalls;
    await _tapCheck(tester);

    expect(api.postCalls, posts + 1);
    expect(purchases.purchaseCalls, 1);
    expect(store.outcomes[paywallUserId], isNull);
    expect(find.byType(PaywallStatusFace), findsNothing);
    expect(tester.widget<PlanCta>(find.byType(PlanCta)).onPressed, isNotNull);
  });

  testWidgets('Check plan that finds Premium leaves the paywall', (
    tester,
  ) async {
    final store =
        FakeActivationPendingStore()
          ..outcomes[paywallUserId] = ActivationOutcome.unconfirmed;
    final api = ScriptedEntitlementsApi(posts: [premiumEntitlement()]);
    final purchases = ScriptedPurchasesService();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );

    await _tapCheck(tester);

    expect(purchases.purchaseCalls, 0);
    expect(store.outcomes[paywallUserId], isNull);
    expect(find.byType(PaywallScreen), findsNothing);
  });

  testWidgets('payment pending keeps the hammock through a Free check', (
    tester,
  ) async {
    final store = FakeActivationPendingStore();
    final api = ScriptedEntitlementsApi();
    final purchases = ScriptedPurchasesService(
      outcomes: const [PurchaseOutcome.paymentPending],
    );
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );

    await _tapBuy(tester);
    _expectStatus(
      tester,
      'paymentPending',
      SurfaceKind.offline,
      'paywall.status.checkAgain',
    );

    await _tapCheck(tester);

    expect(purchases.purchaseCalls, 1);
    expect(store.outcomes[paywallUserId], ActivationOutcome.paymentPending);
    _expectStatus(
      tester,
      'paymentPending',
      SurfaceKind.offline,
      'paywall.status.checkAgain',
    );
  });

  testWidgets('a confirmed purchase shows the broom while it activates', (
    tester,
  ) async {
    final store = FakeActivationPendingStore();
    final api = ScriptedEntitlementsApi(
      gets: [freeEntitlement(), premiumEntitlement()],
    );
    final purchases = ScriptedPurchasesService();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );

    await _tapBuy(tester);

    expect(store.outcomes[paywallUserId], ActivationOutcome.confirmed);
    _expectStatus(
      tester,
      'activating',
      SurfaceKind.error,
      'paywall.status.checkAgain',
    );
    expect(_check(tester).loading, isTrue);

    await tester.pump(const Duration(seconds: 3));
    await paywallFrames(tester);

    expect(purchases.purchaseCalls, 1);
    expect(store.outcomes[paywallUserId], isNull);
    expect(find.byType(PaywallStatusFace), findsNothing);
    expect(find.byType(PaywallPremiumBody), findsOneWidget);
  });

  testWidgets('Check again on a delayed activation checks in place', (
    tester,
  ) async {
    final store =
        FakeActivationPendingStore()
          ..outcomes[paywallUserId] = ActivationOutcome.confirmed;
    final api = ScriptedEntitlementsApi()..postGate = Completer<void>();
    final purchases = ScriptedPurchasesService();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: store,
    );
    expect(_check(tester).loading, isFalse);

    await _tapCheck(tester);
    _expectStatus(
      tester,
      'activating',
      SurfaceKind.error,
      'paywall.status.checkAgain',
    );
    expect(_check(tester).loading, isTrue);
    expect(_check(tester).onPressed, isNull);
    expect(_state(tester).pendingAction, PaywallAction.check);

    api.postGate!.complete();
    await paywallFrames(tester);

    expect(api.postCalls, 1);
    expect(purchases.purchaseCalls, 0);
    expect(_check(tester).loading, isFalse);
    expect(store.outcomes[paywallUserId], ActivationOutcome.confirmed);
    _expectStatus(
      tester,
      'activating',
      SurfaceKind.error,
      'paywall.status.checkAgain',
    );
  });

  testWidgets('a restore during the plan check keeps its status', (
    tester,
  ) async {
    final api = ScriptedEntitlementsApi(posts: [premiumEntitlement()])
      ..postGate = Completer<void>();
    final purchases =
        ScriptedPurchasesService()
          ..restoreOutcome = RestoreOutcome.restored
          ..offeringsGate = Completer<void>();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: FakeActivationPendingStore(),
    );
    expect(find.text(tr('paywall.checkingPlan')), findsOneWidget);

    final consent = tester.widget<RichText>(
      find
          .descendant(
            of: find.byType(PaywallConsent),
            matching: find.byType(RichText),
          )
          .first,
    );
    TapGestureRecognizer? restore;
    consent.text.visitChildren((span) {
      if (span is TextSpan && span.text == tr('paywall.consentRestore')) {
        restore = span.recognizer as TapGestureRecognizer?;
      }
      return true;
    });
    restore!.onTap!();
    await paywallFrames(tester);
    _expectStatus(
      tester,
      'activating',
      SurfaceKind.error,
      'paywall.status.checkAgain',
    );

    purchases.offeringsGate!.complete();
    await paywallFrames(tester);
    _expectStatus(
      tester,
      'activating',
      SurfaceKind.error,
      'paywall.status.checkAgain',
    );

    api.postGate!.complete();
    await paywallFrames(tester);
    expect(purchases.restoreCalls, 1);
    expect(purchases.purchaseCalls, 0);
    expect(find.byType(PaywallPremiumBody), findsOneWidget);
  });

  testWidgets('a status belongs to the account that started it', (
    tester,
  ) async {
    final store =
        FakeActivationPendingStore()
          ..outcomes['22222222-2222-2222-2222-222222222222'] =
              ActivationOutcome.unconfirmed;
    await pumpPaywallScreen(
      tester,
      api: ScriptedEntitlementsApi(),
      purchases: ScriptedPurchasesService(),
      store: store,
    );

    expect(find.byType(PaywallStatusFace), findsNothing);
    expect(tester.widget<PlanCta>(find.byType(PlanCta)).onPressed, isNotNull);
  });

  testWidgets('existing paid Premium wins over a stale status', (tester) async {
    final store =
        FakeActivationPendingStore()
          ..outcomes[paywallUserId] = ActivationOutcome.paymentPending;
    await pumpPaywallScreen(
      tester,
      api: ScriptedEntitlementsApi(gets: [premiumEntitlement()]),
      purchases: ScriptedPurchasesService(),
      store: store,
    );

    expect(find.byType(PaywallStatusFace), findsNothing);
    expect(store.outcomes[paywallUserId], isNull);
  });

  for (final outcome in ActivationOutcome.values) {
    testWidgets('${outcome.name} fits a 320pt phone in Vietnamese', (
      tester,
    ) async {
      final store =
          FakeActivationPendingStore()..outcomes[paywallUserId] = outcome;
      await pumpPaywallScreen(
        tester,
        api: ScriptedEntitlementsApi(),
        purchases: ScriptedPurchasesService(),
        store: store,
        locale: const Locale('vi'),
        size: const Size(320, 568),
      );

      expect(tester.takeException(), isNull);
      expect(find.byType(PaywallStatusFace), findsOneWidget);
      expect(_art(tester).height, 88);
      final button = tester.getRect(find.byKey(PaywallStatusFace.checkKey));
      expect(button.bottom, lessThanOrEqualTo(568));
      expect(button.left, greaterThanOrEqualTo(0));
      expect(button.right, lessThanOrEqualTo(320));
    });
  }
}
