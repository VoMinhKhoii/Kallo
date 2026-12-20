import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/paywall/screens/paywall_screen.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/activation_pending.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/billing/purchases_service.dart';
import 'package:purchases_flutter/purchases_flutter.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../l10n_test_loader.dart';

class PaywallEntitlementsApi extends ApiClient {
  PaywallEntitlementsApi({
    this.failPrePurchaseCheck = false,
    this.premiumBeforePurchase = false,
    this.failGet = false,
  });

  /// The entitlement snapshot itself cannot be read — the provider surfaces an
  /// AsyncError and the paywall never learns which tier this user is on.
  final bool failGet;
  final bool failPrePurchaseCheck;
  final bool premiumBeforePurchase;
  bool purchasesEnabled = true;
  int getCalls = 0;
  int postCalls = 0;

  @override
  Future<T> get<T>(String path) async {
    getCalls += 1;
    if (failGet) {
      throw ApiError('UPSTREAM_UNAVAILABLE', 503, true, 'No entitlement.');
    }
    return freeEntitlement(purchasesEnabled: purchasesEnabled) as T;
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    postCalls += 1;
    if (failPrePurchaseCheck && postCalls == 1) {
      throw ApiError(
        'UPSTREAM_UNAVAILABLE',
        503,
        true,
        'Could not verify purchases.',
      );
    }
    if (premiumBeforePurchase || postCalls > 1) {
      return premiumEntitlement() as T;
    }
    return freeEntitlement(purchasesEnabled: purchasesEnabled) as T;
  }
}

class PaywallPurchasesService extends PurchasesService {
  PaywallPurchasesService({
    List<PurchaseOutcome> outcomes = const [PurchaseOutcome.success],
    this.packages = const [monthlyPackage],
    this.trialEligibleIds,
    this.available = true,
  }) : outcomes = [...outcomes],
       super(apiKey: '');

  /// False stands in for a build with no RevenueCat key — the store is not
  /// open for business and no offering will ever load.
  final bool available;

  /// Which product ids the store would still start a trial on. `null` — the
  /// default — means "every id asked about", so a test that is not about
  /// eligibility gets the same copy the product's own introductory offer
  /// implies. Pass `{}` for a returning subscriber the store would refuse.
  final Set<String>? trialEligibleIds;

  @override
  Future<Set<String>> trialEligibleProductIds(List<String> productIds) async =>
      trialEligibleIds ?? productIds.toSet();

  final List<PurchaseOutcome> outcomes;

  /// What the offering hands back. The default keeps the controller tests on
  /// the single package they were written against.
  final List<Package> packages;

  int purchaseCalls = 0;

  /// The package the last purchase call was made for — how a UI test proves
  /// the CTA bought the row the user picked.
  Package? lastPurchased;

  /// How many times the store was asked to restore — how a UI test proves the
  /// consent line's Restore link reached the store.
  int restoreCalls = 0;

  @override
  Future<RestoreAttempt> restorePurchases(String userId) async {
    restoreCalls += 1;
    return const RestoreAttempt(RestoreOutcome.nothingToRestore);
  }

  @override
  bool get purchasesAvailable => available;

  @override
  Future<List<Package>> getPackages(String userId) async => packages;

  @override
  Future<PurchaseAttempt> purchasePackage(
    String userId,
    Package package,
  ) async {
    purchaseCalls += 1;
    lastPurchased = package;
    final outcome =
        outcomes.isEmpty ? PurchaseOutcome.success : outcomes.removeAt(0);
    return PurchaseAttempt(outcome);
  }
}

Map<String, dynamic> premiumEntitlement() => {
  'tier': 'premium',
  'purchasesEnabled': true,
  'isLifetime': false,
  'expiresAt': '2026-08-01T00:00:00.000Z',
  'willRenew': true,
  'source': 'app_store',
  'hasActiveSubscription': true,
  'features': {
    'ai_analysis': {'allowed': true, 'reason': 'entitled'},
  },
};

Map<String, dynamic> freeEntitlement({bool purchasesEnabled = true}) => {
  'tier': 'free',
  'purchasesEnabled': purchasesEnabled,
  'isLifetime': false,
  'expiresAt': null,
  'willRenew': false,
  'source': null,
  'hasActiveSubscription': false,
  'features': {
    'ai_analysis': {'allowed': false, 'reason': 'not_entitled'},
  },
};

const offeringContext = PresentedOfferingContext('default', null, null);
const monthlyProduct = StoreProduct(
  'kallo_premium_monthly',
  'Monthly Kallo Premium',
  'Kallo Premium Monthly',
  9.99,
  r'$9.99',
  'USD',
  presentedOfferingContext: offeringContext,
  subscriptionPeriod: 'P1M',
);
const monthlyPackage = Package(
  r'$rc_monthly',
  PackageType.monthly,
  monthlyProduct,
  offeringContext,
);

/// A yearly plan carrying a 7-day free introductory period, priced against
/// [monthlyProduct] the way the design reference is: twelve monthly payments
/// struck, the annual price shown.
const annualProduct = StoreProduct(
  'kallo_premium_annual',
  'Annual Kallo Premium',
  'Kallo Premium Annual',
  24.99,
  r'$24.99',
  'USD',
  presentedOfferingContext: offeringContext,
  subscriptionPeriod: 'P1Y',
  introductoryPrice: IntroductoryPrice(0, 'Free', 'P7D', 1, PeriodUnit.day, 7),
);
const annualPackage = Package(
  r'$rc_annual',
  PackageType.annual,
  annualProduct,
  offeringContext,
);

/// The same yearly plan WITHOUT an introductory offer — a storefront that
/// never carried one, as opposed to a customer who has used theirs up.
const annualNoTrialProduct = StoreProduct(
  'kallo_premium_annual',
  'Annual Kallo Premium',
  'Kallo Premium Annual',
  24.99,
  r'$24.99',
  'USD',
  presentedOfferingContext: offeringContext,
  subscriptionPeriod: 'P1Y',
);
const annualNoTrialPackage = Package(
  r'$rc_annual',
  PackageType.annual,
  annualNoTrialProduct,
  offeringContext,
);

/// The shipped iOS pricing: both plans open with a PAID first week — the
/// store charges \$0.99 for 7 days, then the full price renews.
const paidWeek = IntroductoryPrice(
  0.99,
  r'$0.99',
  'P1W',
  1,
  PeriodUnit.week,
  1,
);
const monthlyPaidWeekPackage = Package(
  r'$rc_monthly',
  PackageType.monthly,
  StoreProduct(
    'kallo_premium_monthly',
    'Monthly Kallo Premium',
    'Kallo Premium Monthly',
    8.99,
    r'$8.99',
    'USD',
    presentedOfferingContext: offeringContext,
    subscriptionPeriod: 'P1M',
    introductoryPrice: paidWeek,
  ),
  offeringContext,
);
const annualPaidWeekPackage = Package(
  r'$rc_annual',
  PackageType.annual,
  StoreProduct(
    'kallo_premium_annual',
    'Annual Kallo Premium',
    'Kallo Premium Annual',
    34.99,
    r'$34.99',
    'USD',
    presentedOfferingContext: offeringContext,
    subscriptionPeriod: 'P1Y',
    introductoryPrice: paidWeek,
  ),
  offeringContext,
);

const lifetimeProduct = StoreProduct(
  'kallo_premium_lifetime',
  'Lifetime Kallo Premium',
  'Kallo Premium Lifetime',
  99.99,
  r'$99.99',
  'USD',
  presentedOfferingContext: offeringContext,
);
const lifetimePackage = Package(
  r'$rc_lifetime',
  PackageType.lifetime,
  lifetimeProduct,
  offeringContext,
);

/// In-memory [ActivationPendingStore]. The real one writes through
/// `flutter_secure_storage`, whose platform-channel reply never arrives inside
/// a widget test's fake-async zone — a purchase would hang forever on `mark`.
class FakeActivationPendingStore implements ActivationPendingStore {
  final marked = <String>{};
  final outcomes = <String, ActivationOutcome>{};

  @override
  Future<void> mark(String userId) async {
    marked.add(userId);
    outcomes.remove(userId);
  }

  @override
  Future<void> clear(String userId) async {
    marked.remove(userId);
    outcomes.remove(userId);
  }

  @override
  Future<void> recordOutcome(String userId, ActivationOutcome outcome) async {
    marked.add(userId);
    outcomes[userId] = outcome;
  }

  @override
  Future<ActivationOutcome?> outcome(String userId) async => outcomes[userId];

  @override
  Future<bool> isPending(String userId) async => marked.contains(userId);

  @override
  Future<void> recordRecoveryAttempt(String userId) async {}
}

class ScriptedEntitlementsApi extends ApiClient {
  ScriptedEntitlementsApi({List<Object>? gets, List<Object>? posts})
    : gets = gets ?? [],
      posts = posts ?? [];

  final List<Object> gets;
  final List<Object> posts;
  Completer<void>? getGate;
  Completer<void>? postGate;
  int getCalls = 0;
  int postCalls = 0;

  @override
  Future<T> get<T>(String path) async {
    getCalls += 1;
    final gate = getGate;
    if (gate != null) await gate.future;
    return _answer<T>(gets);
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    postCalls += 1;
    final gate = postGate;
    if (gate != null) await gate.future;
    return _answer<T>(posts);
  }

  T _answer<T>(List<Object> script) {
    final next = script.isEmpty ? freeEntitlement() : script.removeAt(0);
    if (next is Exception) throw next;
    return next as T;
  }
}

ApiError entitlementOutage() =>
    ApiError('UPSTREAM_UNAVAILABLE', 503, true, 'No entitlement.');

class ScriptedPurchasesService extends PaywallPurchasesService {
  ScriptedPurchasesService({super.outcomes, List<Object>? offerings})
    : offerings = offerings ?? [],
      super(packages: const [annualPackage, monthlyPackage]);

  final List<Object> offerings;
  Completer<void>? offeringsGate;
  int offeringsCalls = 0;
  RestoreOutcome restoreOutcome = RestoreOutcome.nothingToRestore;

  @override
  Future<RestoreAttempt> restorePurchases(String userId) async {
    restoreCalls += 1;
    return RestoreAttempt(restoreOutcome);
  }

  @override
  Future<List<Package>> getPackages(String userId) async {
    offeringsCalls += 1;
    final gate = offeringsGate;
    if (gate != null) await gate.future;
    final next = offerings.isEmpty ? packages : offerings.removeAt(0);
    if (next is Exception) throw next;
    return next as List<Package>;
  }
}

const paywallUserId = '11111111-1111-1111-1111-111111111111';

Session paywallSession({String userId = paywallUserId}) => Session(
  accessToken: 'token',
  tokenType: 'bearer',
  user: User(
    id: userId,
    appMetadata: const {},
    userMetadata: const {},
    aud: 'authenticated',
    createdAt: '2026-07-28T00:00:00.000Z',
  ),
);

Future<void> paywallFrames(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
}

Future<void> pumpPaywallScreen(
  WidgetTester tester, {
  required ApiClient api,
  required PurchasesService purchases,
  required ActivationPendingStore store,
  String userId = paywallUserId,
  Locale locale = const Locale('en'),
  Size size = const Size(390, 844),
}) async {
  final router = GoRouter(
    initialLocation: '/paywall',
    routes: [
      GoRoute(path: '/paywall', builder: (_, _) => const PaywallScreen()),
      GoRoute(path: '/dashboard', builder: (_, _) => const SizedBox.shrink()),
      GoRoute(path: '/logging', builder: (_, _) => const SizedBox.shrink()),
    ],
  );
  tester.view.physicalSize = size * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      key: UniqueKey(),
      overrides: [
        currentSessionProvider.overrideWith(
          (ref) => paywallSession(userId: userId),
        ),
        apiClientProvider.overrideWithValue(api),
        purchasesServiceProvider.overrideWithValue(purchases),
        activationPendingStoreProvider.overrideWithValue(store),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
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
  await paywallFrames(tester);
}
