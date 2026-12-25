import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/plan_cta.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/plan_toggle.dart';
import 'package:kallo_mobile/shared/widgets/feedback/inline_retry.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

import '../paywall_test_support.dart';

PlanCta _cta(WidgetTester tester) =>
    tester.widget<PlanCta>(find.byType(PlanCta));

PlanToggle _toggle(WidgetTester tester) =>
    tester.widget<PlanToggle>(find.byType(PlanToggle));

InlineRetry _retry(WidgetTester tester) =>
    tester.widget<InlineRetry>(find.byType(InlineRetry));

void _expectNothingToBuy(WidgetTester tester, {required String period}) {
  expect(_cta(tester).onPressed, isNull);
  expect(_cta(tester).loading, isFalse);
  expect(_cta(tester).label, tr('paywall.purchase'));
  expect(_cta(tester).chipLabel, isNull);
  expect(find.text('— ${tr(period)}'), findsOneWidget);
  expect(find.textContaining(r'$'), findsNothing);
  expect(find.text(tr('paywall.verifyPending')), findsNothing);
}

void main() {
  testWidgets('while the plan is checked the switch works and nothing sells', (
    tester,
  ) async {
    final api = ScriptedEntitlementsApi()..getGate = Completer<void>();
    final purchases = ScriptedPurchasesService();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: FakeActivationPendingStore(),
    );

    expect(find.text(tr('paywall.checkingPlan')), findsOneWidget);
    expect(find.byType(InlineRetry), findsNothing);
    expect(_toggle(tester).onChanged, isNotNull);
    _expectNothingToBuy(tester, period: 'paywall.perYear');

    await tester.tap(find.text(tr('paywall.toggleMonthly')));
    await paywallFrames(tester);
    _expectNothingToBuy(tester, period: 'paywall.perMonth');

    api.getGate!.complete();
    await paywallFrames(tester);

    expect(find.text(tr('paywall.checkingPlan')), findsNothing);
    expect(_cta(tester).gold, isFalse);
    expect(
      _cta(tester).label,
      tr('paywall.startMonthly', namedArgs: {'price': r'$9.99'}),
    );
    expect(_cta(tester).onPressed, isNotNull);
    expect(purchases.purchaseCalls, 0);
  });

  testWidgets('prices that fail to load are retried in place', (tester) async {
    final purchases = ScriptedPurchasesService(
      offerings: [Exception('offerings unavailable')],
    );
    await pumpPaywallScreen(
      tester,
      api: ScriptedEntitlementsApi(),
      purchases: purchases,
      store: FakeActivationPendingStore(),
    );

    expect(find.text(tr('paywall.pricesFailed')), findsOneWidget);
    expect(_retry(tester).busy, isFalse);
    expect(_toggle(tester).onChanged, isNotNull);
    _expectNothingToBuy(tester, period: 'paywall.perYear');
    final message = tester.getRect(find.text(tr('paywall.pricesFailed')));
    final retry = tester.getRect(find.text(tr('common.retry')));
    final cta = tester.getRect(find.byType(PlanCta));
    expect(message.bottom, lessThanOrEqualTo(retry.top));
    expect(retry.bottom, lessThanOrEqualTo(cta.top));
    expect(cta.top - retry.bottom, lessThan(24));

    await tester.tap(find.text(tr('paywall.toggleMonthly')));
    await paywallFrames(tester);

    purchases.offeringsGate = Completer<void>();
    await tester.tap(find.text(tr('common.retry')));
    await tester.pump();
    expect(_retry(tester).busy, isTrue);
    expect(_cta(tester).loading, isFalse);
    expect(_toggle(tester).onChanged, isNotNull);
    await tester.tap(find.byType(InlineRetry), warnIfMissed: false);
    await tester.pump();
    expect(purchases.offeringsCalls, 2);

    purchases.offeringsGate!.complete();
    await paywallFrames(tester);

    expect(find.byType(InlineRetry), findsNothing);
    expect(purchases.offeringsCalls, 2);
    expect(purchases.purchaseCalls, 0);
    expect(_cta(tester).gold, isFalse);
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('an enabled store with no prices can be retried', (tester) async {
    final purchases = ScriptedPurchasesService(
      offerings: [
        const <Package>[],
        const [lifetimePackage],
      ],
    );
    await pumpPaywallScreen(
      tester,
      api: ScriptedEntitlementsApi(),
      purchases: purchases,
      store: FakeActivationPendingStore(),
    );

    expect(find.text(tr('paywall.pricesFailed')), findsOneWidget);
    _expectNothingToBuy(tester, period: 'paywall.perYear');
    await tester.tap(find.text(tr('paywall.toggleMonthly')));
    await paywallFrames(tester);
    _expectNothingToBuy(tester, period: 'paywall.perMonth');
    await tester.tap(find.text(tr('common.retry')));
    await paywallFrames(tester);

    _expectNothingToBuy(tester, period: 'paywall.perMonth');
    await tester.tap(find.text(tr('common.retry')));
    await paywallFrames(tester);
    expect(purchases.offeringsCalls, 3);
    expect(purchases.purchaseCalls, 0);
    expect(_toggle(tester).yearly, isFalse);
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('an unreadable account retries the account read itself', (
    tester,
  ) async {
    final api = ScriptedEntitlementsApi(gets: [entitlementOutage()]);
    final purchases = ScriptedPurchasesService();
    await pumpPaywallScreen(
      tester,
      api: api,
      purchases: purchases,
      store: FakeActivationPendingStore(),
    );

    expect(find.text(tr('paywall.pricesFailed')), findsOneWidget);
    expect(purchases.offeringsCalls, 0);
    final gets = api.getCalls;

    await tester.tap(find.text(tr('common.retry')));
    await paywallFrames(tester);

    expect(api.getCalls, gets + 1);
    expect(api.postCalls, 0);
    expect(purchases.offeringsCalls, 1);
    expect(find.byType(InlineRetry), findsNothing);
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('the failed face fits a 320pt phone in Vietnamese', (
    tester,
  ) async {
    await pumpPaywallScreen(
      tester,
      api: ScriptedEntitlementsApi(),
      purchases: ScriptedPurchasesService(
        offerings: [Exception('offerings unavailable')],
      ),
      store: FakeActivationPendingStore(),
      locale: const Locale('vi'),
      size: const Size(320, 568),
    );

    expect(tester.takeException(), isNull);
    expect(find.text(tr('paywall.pricesFailed')), findsOneWidget);
    for (final label in ['paywall.toggleMonthly', 'paywall.toggleYearly']) {
      final rect = tester.getRect(find.text(tr(label)));
      expect(rect.left, greaterThanOrEqualTo(0));
      expect(rect.right, lessThanOrEqualTo(320));
    }
    expect(tester.getRect(find.byType(PlanCta)).bottom, lessThan(568));
  });
}
