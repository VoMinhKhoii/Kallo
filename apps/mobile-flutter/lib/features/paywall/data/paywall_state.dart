import 'package:purchases_flutter/purchases_flutter.dart';

import '../../../services/billing/activation_pending.dart';

enum PaywallPhase { loading, ready, loadError, unavailable, purchasing, status }

enum PaywallAction { purchase, restore, check, reload }

enum PaywallStatus { unconfirmed, paymentPending, activating }

PaywallStatus paywallStatusFor(ActivationOutcome outcome) => switch (outcome) {
  ActivationOutcome.unconfirmed => PaywallStatus.unconfirmed,
  ActivationOutcome.paymentPending => PaywallStatus.paymentPending,
  ActivationOutcome.confirmed => PaywallStatus.activating,
};

class PaywallState {
  const PaywallState({
    this.phase = PaywallPhase.loading,
    this.packages = const [],
    this.trialEligibleProductIds = const {},
    this.pendingAction,
    this.status,
  });

  final PaywallPhase phase;
  final List<Package> packages;
  final PaywallAction? pendingAction;
  final PaywallStatus? status;
  final Set<String> trialEligibleProductIds;

  bool get reloading => pendingAction == PaywallAction.reload;

  bool get acting => pendingAction != null && !reloading;

  PaywallState copyWith({
    PaywallPhase? phase,
    List<Package>? packages,
    Set<String>? trialEligibleProductIds,
  }) => PaywallState(
    phase: phase ?? this.phase,
    packages: packages ?? this.packages,
    trialEligibleProductIds:
        trialEligibleProductIds ?? this.trialEligibleProductIds,
    pendingAction: pendingAction,
    status: (phase ?? this.phase) == PaywallPhase.status ? status : null,
  );

  PaywallState withStatus(PaywallStatus status) => PaywallState(
    phase: PaywallPhase.status,
    packages: packages,
    trialEligibleProductIds: trialEligibleProductIds,
    pendingAction: pendingAction,
    status: status,
  );

  PaywallState withPendingAction(PaywallAction? action) => PaywallState(
    phase: phase,
    packages: packages,
    trialEligibleProductIds: trialEligibleProductIds,
    pendingAction: action,
    status: status,
  );
}

enum PaywallActionResult {
  unlocked,
  pending,
  paymentPending,
  unconfirmed,
  notPurchased,
  checkFailed,
  cancelled,
  nothingToRestore,
  accountConflict,
  error,
}
