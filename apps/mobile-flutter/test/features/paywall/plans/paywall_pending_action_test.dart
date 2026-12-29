import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/paywall/data/paywall_controller.dart';
import 'package:kallo_mobile/features/paywall/screens/paywall_screen.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/paywall_consent.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/plan_cta.dart';
import 'package:kallo_mobile/features/paywall/widgets/plans/plan_toggle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/activation_pending.dart';
import 'package:kallo_mobile/services/billing/purchases_service.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:purchases_flutter/purchases_flutter.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../../l10n_test_loader.dart';
import '../paywall_test_support.dart';

class _GatedApi extends PaywallEntitlementsApi {
  _GatedApi({super.premiumBeforePurchase});

  Completer<void>? postGate;

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    final gate = postGate;
    if (gate != null) await gate.future;
    return super.post<T>(path, body);
  }
}

class _GatedPurchases extends PaywallPurchasesService {
  _GatedPurchases() : super(packages: const [annualPackage, monthlyPackage]);

  final restoreGate = Completer<RestoreAttempt>();
  final purchaseGate = Completer<PurchaseAttempt>();

  @override
  Future<RestoreAttempt> restorePurchases(String userId) {
    restoreCalls += 1;
    return restoreGate.future;
  }

  @override
  Future<PurchaseAttempt> purchasePackage(String userId, Package package) {
    purchaseCalls += 1;
    return purchaseGate.future;
  }
}

Session _session() => Session(
  accessToken: 'token',
  tokenType: 'bearer',
  user: const User(
    id: '11111111-1111-1111-1111-111111111111',
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-07-28T00:00:00.000Z',
  ),
);

Future<void> _frames(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
}

Future<ProviderContainer> _pump(
  WidgetTester tester, {
  required ApiClient api,
  required PurchasesService purchases,
}) async {
  final router = GoRouter(
    initialLocation: '/paywall',
    routes: [
      GoRoute(path: '/paywall', builder: (_, _) => const PaywallScreen()),
      GoRoute(path: '/dashboard', builder: (_, _) => const SizedBox.shrink()),
      GoRoute(path: '/logging', builder: (_, _) => const SizedBox.shrink()),
    ],
  );
  tester.view.physicalSize = const Size(390, 844) * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        currentSessionProvider.overrideWith((ref) => _session()),
        apiClientProvider.overrideWithValue(api),
        purchasesServiceProvider.overrideWithValue(purchases),
        activationPendingStoreProvider.overrideWithValue(
          FakeActivationPendingStore(),
        ),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: const Locale('en'),
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp.router(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                routerConfig: router,
                builder:
                    (context, child) => MediaQuery(
                      data: MediaQuery.of(
                        context,
                      ).copyWith(disableAnimations: true),
                      child: child!,
                    ),
              ),
        ),
      ),
    ),
  );
  await _frames(tester);
  return ProviderScope.containerOf(tester.element(find.byType(PaywallScreen)));
}

PlanCta _cta(WidgetTester tester) =>
    tester.widget<PlanCta>(find.byType(PlanCta));

TextSpan _restoreLink(WidgetTester tester) {
  final rich = tester.widget<RichText>(
    find
        .descendant(
          of: find.byType(PaywallConsent),
          matching: find.byType(RichText),
        )
        .first,
  );
  TextSpan? restore;
  rich.text.visitChildren((span) {
    if (span is TextSpan && span.text == tr('paywall.consentRestore')) {
      restore = span;
    }
    return true;
  });
  return restore!;
}

void _tapRestore(WidgetTester tester) =>
    (_restoreLink(tester).recognizer! as TapGestureRecognizer).onTap!();

Finder get _restoring => find.byKey(PaywallConsent.restoringKey);

void main() {
  testWidgets('restore spins by its link and never on the buy button', (
    tester,
  ) async {
    final purchases = _GatedPurchases();
    final container = await _pump(
      tester,
      api: _GatedApi(),
      purchases: purchases,
    );
    expect(_restoring, findsNothing);

    _tapRestore(tester);
    await _frames(tester);

    expect(purchases.restoreCalls, 1);
    expect(
      container.read(paywallControllerProvider).pendingAction,
      PaywallAction.restore,
    );
    expect(_restoring, findsOneWidget);
    expect(_cta(tester).loading, isFalse);
    expect(_cta(tester).onPressed, isNull);
    expect(
      tester.widget<PlanToggle>(find.byType(PlanToggle)).onChanged,
      isNull,
    );
    expect(_restoreLink(tester).recognizer, isNull);

    await tester.tap(find.byType(PlanCta));
    await _frames(tester);
    expect(purchases.purchaseCalls, 0);

    purchases.restoreGate.complete(
      const RestoreAttempt(RestoreOutcome.nothingToRestore),
    );
    await _frames(tester);

    expect(_restoring, findsNothing);
    expect(container.read(paywallControllerProvider).pendingAction, isNull);
    expect(container.read(paywallControllerProvider).phase, PaywallPhase.ready);
    expect(_cta(tester).onPressed, isNotNull);
    expect(_restoreLink(tester).recognizer, isNotNull);
    expect(find.text(tr('paywall.restoreNothing')), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('a restored purchase lands on the activating status', (
    tester,
  ) async {
    final api = _GatedApi(premiumBeforePurchase: true)
      ..postGate = Completer<void>();
    final purchases = _GatedPurchases();
    await _pump(tester, api: api, purchases: purchases);

    _tapRestore(tester);
    await _frames(tester);
    purchases.restoreGate.complete(
      const RestoreAttempt(RestoreOutcome.restored),
    );
    await _frames(tester);

    expect(find.text(tr('paywall.status.activating.title')), findsOneWidget);
    expect(find.byType(PlanCta), findsNothing);

    api.postGate!.complete();
    await _frames(tester);
    expect(api.postCalls, 1);
    expect(find.text(tr('paywall.status.activating.title')), findsNothing);
  });

  testWidgets('a purchase spins the buy button from the pre-store check on', (
    tester,
  ) async {
    final api = _GatedApi()..postGate = Completer<void>();
    final purchases = _GatedPurchases();
    final container = await _pump(tester, api: api, purchases: purchases);

    await tester.tap(find.byType(PlanCta));
    await _frames(tester);

    expect(
      container.read(paywallControllerProvider).pendingAction,
      PaywallAction.purchase,
    );
    expect(purchases.purchaseCalls, 0);
    expect(_cta(tester).loading, isTrue);
    expect(_restoring, findsNothing);
    expect(_restoreLink(tester).recognizer, isNull);

    api.postGate!.complete();
    await _frames(tester);
    expect(purchases.purchaseCalls, 1);
    expect(_cta(tester).loading, isTrue);
    expect(_restoreLink(tester).recognizer, isNull);

    purchases.purchaseGate.complete(
      const PurchaseAttempt(PurchaseOutcome.userCancelled),
    );
    await _frames(tester);

    expect(container.read(paywallControllerProvider).pendingAction, isNull);
    expect(container.read(paywallControllerProvider).phase, PaywallPhase.ready);
    expect(_cta(tester).loading, isFalse);
    expect(_cta(tester).onPressed, isNotNull);
    expect(_restoreLink(tester).recognizer, isNotNull);
    expect(purchases.restoreCalls, 0);
  });
}
