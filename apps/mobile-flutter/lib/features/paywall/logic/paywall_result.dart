import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../shared/widgets/toast/top_toast.dart';
import '../data/paywall_controller.dart';
import '../../../shell/nav/nav_actions.dart';

/// Applies the shared navigation/toast behavior for purchase and restore
/// outcomes. User cancellation is intentionally silent.
void handlePaywallResult(BuildContext context, PaywallActionResult result) {
  switch (result) {
    case PaywallActionResult.unlocked:
      popOrOpenLogging(context);
    case PaywallActionResult.nothingToRestore:
      showTopToast(
        context,
        tr('paywall.restoreNothing'),
        variant: TopToastVariant.error,
      );
    case PaywallActionResult.accountConflict:
      showTopToast(
        context,
        tr('paywall.restoreAccountConflict'),
        variant: TopToastVariant.error,
      );
    case PaywallActionResult.error:
      showTopToast(
        context,
        tr('paywall.purchaseError'),
        variant: TopToastVariant.error,
      );
    case PaywallActionResult.checkFailed:
      showTopToast(context, tr('common.error'), variant: TopToastVariant.error);
    case PaywallActionResult.pending ||
        PaywallActionResult.paymentPending ||
        PaywallActionResult.unconfirmed ||
        PaywallActionResult.notPurchased ||
        PaywallActionResult.cancelled:
      break;
  }
}
