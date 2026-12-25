/// Paywall UI state machine — loads RC offerings, runs the purchase/restore
/// flow, and (on success) polls the SERVER entitlement endpoint until the tier
/// flips to premium. The client never self-grants.
library;

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:purchases_flutter/purchases_flutter.dart';

import '../../../services/analytics/analytics.dart';
import '../logic/purchase_tracking.dart';
import '../../../services/analytics/analytics_events.dart';
import '../../../services/billing/activation_pending.dart';
import '../../../services/billing/entitlement_state.dart';
import '../../../services/billing/entitlements_provider.dart';
import '../../../services/billing/purchases_service.dart';
import '../../../services/auth/session_provider.dart';
import '../logic/plan_pricing.dart';
import 'paywall_state.dart';

export 'paywall_state.dart';

@visibleForTesting
PaywallActionResult? immediateResultForRestore(RestoreOutcome outcome) {
  return switch (outcome) {
    RestoreOutcome.restored => null,
    RestoreOutcome.nothingToRestore => PaywallActionResult.nothingToRestore,
    RestoreOutcome.accountConflict => PaywallActionResult.accountConflict,
    RestoreOutcome.error => PaywallActionResult.error,
  };
}

@visibleForTesting
PaywallActionResult resultAfterEntitlementPoll(bool premium) {
  return premium ? PaywallActionResult.unlocked : PaywallActionResult.pending;
}

class PaywallController extends AutoDisposeNotifier<PaywallState> {
  static const _preStoreReconcileReuseWindow = Duration(minutes: 1);

  // AutoDispose: the paywall can be popped mid-await (offerings fetch, purchase,
  // poll). Writing `state` after disposal throws, so gate every post-await write
  // on this flag.
  bool _disposed = false;
  int _operationGeneration = 0;
  int? _activeOperation;
  DateTime? _lastPreStoreReconciledAt;
  bool _entitlementReadFailed = false;

  @override
  PaywallState build() {
    _disposed = false;
    _operationGeneration += 1;
    _activeOperation = null;
    _lastPreStoreReconciledAt = null;
    _entitlementReadFailed = false;
    // A Supabase token refresh replaces the Session object even though the
    // authenticated user is unchanged. Watch only the selected user id so a
    // refresh cannot reset a ready paywall in the middle of a purchase.
    final userId = ref.watch(
      currentSessionProvider.select((session) => session?.user.id),
    );
    // The paywall consumes the entitlement snapshot across load, tap-time
    // verification, and post-store polling. Keep the auto-dispose family
    // member alive for that whole screen lifetime so a tap cannot recreate it
    // and issue a duplicate background fetch beside the explicit refresh.
    if (userId != null) {
      ref.listen(entitlementsProvider(userId), (_, _) {});
    }
    ref.onDispose(() => _disposed = true);
    // Kick off the offerings load once when the paywall mounts.
    Future.microtask(loadOfferings);
    ref.read(analyticsProvider).capture(AnalyticsEvents.paywallViewed);
    return const PaywallState();
  }

  PurchasesService get _purchases => ref.read(purchasesServiceProvider);
  String? get _userId => ref.read(currentSessionProvider)?.user.id;

  /// Write [state] only if the notifier is still alive (dispose-safe).
  void _set(PaywallState next) {
    if (_disposed) return;
    state = next;
  }

  bool _isCurrentUser(String userId) => !_disposed && _userId == userId;

  Future<void> loadOfferings() async {
    if (_disposed) return;
    final userId = _userId;
    if (!_purchases.purchasesAvailable || userId == null) {
      _set(state.copyWith(phase: PaywallPhase.unavailable));
      return;
    }
    _set(state.copyWith(phase: PaywallPhase.loading));
    await _load(userId, () => ref.read(entitlementsProvider(userId).future));
  }

  Future<void> retryLoad() async {
    final userId = _userId;
    if (userId == null || state.phase != PaywallPhase.loadError) return;
    final operation = _beginOperation(PaywallAction.reload);
    if (operation == null) return;
    try {
      final entitlements = entitlementsProvider(userId);
      await _load(
        userId,
        _entitlementReadFailed
            ? () => ref.read(entitlements.notifier).refreshSnapshot()
            : () => ref.read(entitlements.future),
      );
    } finally {
      _endOperation(operation);
    }
  }

  Future<void> _load(
    String userId,
    Future<EntitlementState?> Function() readEntitlement,
  ) async {
    final EntitlementState? entitlement;
    try {
      entitlement = await readEntitlement();
    } catch (_) {
      if (!_loadSuperseded(userId)) _failLoad(entitlementRead: true);
      return;
    }
    if (_loadSuperseded(userId)) return;
    if (entitlement == null) return _failLoad(entitlementRead: true);
    _entitlementReadFailed = false;
    final pendingStore = ref.read(activationPendingStoreProvider);
    // Complimentary Premium still loads offerings: the user has not paid.
    if (entitlement.hasPaidPremium) {
      await pendingStore.clear(userId);
      if (!_loadSuperseded(userId)) {
        _set(state.copyWith(phase: PaywallPhase.ready, packages: const []));
      }
      return;
    }
    final outcome = await pendingStore.outcome(userId);
    if (_loadSuperseded(userId)) return;
    if (outcome != null) {
      _set(state.withStatus(paywallStatusFor(outcome)));
      return;
    }
    if (!entitlement.purchasesEnabled) {
      _set(state.copyWith(phase: PaywallPhase.unavailable));
      return;
    }
    try {
      final packages = await _purchases.getPackages(userId);
      if (_loadSuperseded(userId)) return;
      if (splitPlans(packages) case (annual: null, monthly: null)) {
        return _failLoad(entitlementRead: false);
      }
      // Asked once, with the offerings: the answer is a property of the store
      // account, so it cannot change while this sheet is open.
      final eligible = await _purchases.trialEligibleProductIds([
        for (final package in packages) package.storeProduct.identifier,
      ]);
      if (_loadSuperseded(userId)) return;
      _set(
        state.copyWith(
          phase: PaywallPhase.ready,
          packages: packages,
          trialEligibleProductIds: eligible,
        ),
      );
    } catch (_) {
      if (!_loadSuperseded(userId)) _failLoad(entitlementRead: false);
    }
  }

  bool _loadSuperseded(String userId) =>
      !_isCurrentUser(userId) || state.phase == PaywallPhase.status;

  void _failLoad({required bool entitlementRead}) {
    _entitlementReadFailed = entitlementRead;
    _set(state.copyWith(phase: PaywallPhase.loadError, packages: const []));
  }

  /// Purchase a package, then poll the server for the entitlement flip.
  Future<PaywallActionResult> purchase(Package package) async {
    final userId = _userId;
    if (userId == null) return PaywallActionResult.error;
    final operation = _beginOperation(PaywallAction.purchase);
    if (operation == null) return PaywallActionResult.error;
    try {
      // Reconcile at the final pre-store boundary to recover a missed webhook.
      // A recent successful reconcile can be reused for one server rate-limit
      // window; the lightweight snapshot fetch still rechecks the emergency
      // commerce switch before every StoreKit call.
      final entitlement = await _preStoreEntitlement(userId);
      if (!_isCurrentUser(userId)) return PaywallActionResult.error;
      if (entitlement == null) {
        // A transient reconciliation failure is not evidence that commerce
        // was disabled. Block this attempt but keep packages retryable.
        _set(state.copyWith(phase: PaywallPhase.ready));
        return PaywallActionResult.error;
      }
      if (entitlement.hasPaidPremium) {
        _set(state.copyWith(phase: PaywallPhase.ready, packages: const []));
        return PaywallActionResult.unlocked;
      }
      if (!entitlement.purchasesEnabled) {
        _set(state.copyWith(phase: PaywallPhase.unavailable));
        return PaywallActionResult.error;
      }
      _set(state.copyWith(phase: PaywallPhase.purchasing));
      // Record the attempt BEFORE handing control to the store. The likeliest
      // interruption is a purchase whose app is backgrounded or killed before
      // the future below completes — a marker written afterwards would be
      // missing in exactly the case it exists for. An abandoned checkout costs
      // one wasted reconcile; a lost one costs a customer their money.
      final pendingStore = ref.read(activationPendingStoreProvider);
      await pendingStore.mark(userId);
      final analytics = ref.read(analyticsProvider);
      trackCheckoutStarted(analytics, package.identifier);
      final result = await _purchases.purchasePackage(userId, package);
      // Guard first: an account switch while the store sheet was open has
      // already moved PostHog's identity, and the result is not theirs.
      if (!_isCurrentUser(userId)) return PaywallActionResult.error;
      trackPurchaseResult(analytics, result, package.identifier);
      if (result.isCancelled) {
        // Explicitly dismissed, so no money moved and nothing needs healing.
        await pendingStore.clear(userId);
        _set(state.copyWith(phase: PaywallPhase.ready));
        return PaywallActionResult.cancelled;
      }
      if (!result.needsReconcile) {
        if (result.outcome == PurchaseOutcome.accountConflict) {
          _set(state.copyWith(phase: PaywallPhase.ready));
          return PaywallActionResult.accountConflict;
        }
        if (result.outcome == PurchaseOutcome.paymentPending) {
          return await _holdStatus(userId, ActivationOutcome.paymentPending);
        }
        if (result.outcome == PurchaseOutcome.unconfirmed) {
          return await _holdStatus(userId, ActivationOutcome.unconfirmed);
        }
        _set(state.copyWith(phase: PaywallPhase.ready));
        return PaywallActionResult.error;
      }
      return await _pollAfterStoreSuccess(userId: userId);
    } finally {
      _endOperation(operation);
    }
  }

  /// Restore prior purchases, then poll the server for the entitlement flip.
  Future<PaywallActionResult> restore() async {
    final userId = _userId;
    if (userId == null) return PaywallActionResult.error;
    final operation = _beginOperation(PaywallAction.restore);
    if (operation == null) return PaywallActionResult.error;
    try {
      final restoreAttempt = await _purchases.restorePurchases(userId);
      if (!_isCurrentUser(userId)) return PaywallActionResult.error;
      final immediateResult = immediateResultForRestore(restoreAttempt.outcome);
      if (immediateResult != null) return immediateResult;
      return await _pollAfterStoreSuccess(userId: userId);
    } finally {
      _endOperation(operation);
    }
  }

  /// Retry server activation after a deferred payment or webhook delay.
  /// This is deliberately user-triggered so pending states never become a
  /// permanent spinner or an unbounded background poll.
  Future<PaywallActionResult> retryActivation() async {
    final userId = _userId;
    final status = state.status;
    if (userId == null) return PaywallActionResult.error;
    final operation = _beginOperation(PaywallAction.check);
    if (operation == null) return PaywallActionResult.error;
    try {
      final entitlement =
          await ref.read(entitlementsProvider(userId).notifier).reconcile();
      if (!_isCurrentUser(userId)) return PaywallActionResult.error;
      if (entitlement == null) return PaywallActionResult.checkFailed;
      final pendingStore = ref.read(activationPendingStoreProvider);
      if (entitlement.hasPaidPremium) {
        await pendingStore.clear(userId);
        _set(state.copyWith(phase: PaywallPhase.ready, packages: const []));
        return PaywallActionResult.unlocked;
      }
      if (status != PaywallStatus.unconfirmed) {
        return PaywallActionResult.pending;
      }
      await pendingStore.clear(userId);
      if (!_isCurrentUser(userId)) return PaywallActionResult.error;
      _set(state.copyWith(phase: PaywallPhase.loading));
      await _load(userId, () => ref.read(entitlementsProvider(userId).future));
      return PaywallActionResult.notPurchased;
    } finally {
      _endOperation(operation);
    }
  }

  Future<PaywallActionResult> _holdStatus(
    String userId,
    ActivationOutcome outcome,
  ) async {
    await ref
        .read(activationPendingStoreProvider)
        .recordOutcome(userId, outcome);
    if (!_isCurrentUser(userId)) return PaywallActionResult.error;
    _set(state.withStatus(paywallStatusFor(outcome)));
    return outcome == ActivationOutcome.unconfirmed
        ? PaywallActionResult.unconfirmed
        : PaywallActionResult.paymentPending;
  }

  Future<EntitlementState?> _preStoreEntitlement(String userId) async {
    final entitlements = ref.read(entitlementsProvider(userId).notifier);
    final lastReconcile = _lastPreStoreReconciledAt;
    if (lastReconcile != null &&
        DateTime.now().difference(lastReconcile) <
            _preStoreReconcileReuseWindow) {
      return entitlements.refreshSnapshot();
    }

    final entitlement = await entitlements.reconcile();
    if (entitlement?.purchasesEnabled == true && _isCurrentUser(userId)) {
      _lastPreStoreReconciledAt = DateTime.now();
    }
    return entitlement;
  }

  int? _beginOperation(PaywallAction action) {
    if (_activeOperation != null) return null;
    final operation = _operationGeneration;
    _activeOperation = operation;
    _set(state.withPendingAction(action));
    return operation;
  }

  void _endOperation(int operation) {
    if (_activeOperation == operation) {
      _activeOperation = null;
      _set(state.withPendingAction(null));
    }
  }

  Future<PaywallActionResult> _pollAfterStoreSuccess({
    required String userId,
  }) async {
    final pendingStore = ref.read(activationPendingStoreProvider);
    await pendingStore.recordOutcome(userId, ActivationOutcome.confirmed);
    if (!_isCurrentUser(userId)) return PaywallActionResult.error;
    _set(state.withStatus(PaywallStatus.activating));
    final premium =
        await ref
            .read(entitlementsProvider(userId).notifier)
            .pollUntilPremium();
    if (premium) await pendingStore.clear(userId);
    if (!_isCurrentUser(userId)) return PaywallActionResult.error;
    if (premium) _set(state.copyWith(phase: PaywallPhase.ready));
    // A confirmed store transaction can precede its webhook. Keep this pending
    // instead of misreporting a valid restore as "nothing to restore".
    return resultAfterEntitlementPoll(premium);
  }
}

final paywallControllerProvider =
    AutoDisposeNotifierProvider<PaywallController, PaywallState>(
      PaywallController.new,
    );
