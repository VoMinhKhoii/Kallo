import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/logging/cheat.dart';
import '../../../../models/logging/scan_outcome.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/logging_providers.dart';
import '../../widgets/sheets/scan/screen.dart';
import '../relog/scan_purpose.dart';

/// Scan → amount/review → commit, by barcode OR by the nutrition table printed
/// on the package. [ScanPurpose] decides what committing means: log the meal on
/// the spot, or hand the product back to the composer as a pick.
///
/// A saved meal toasts from here, whichever purpose asked for the sheet — the
/// nutrition-LABEL branch always saves (a photographed table is not a product
/// the server can re-resolve, so there is no reference to hand back), and it
/// persists in one server call with no pending card, so the toast is the only
/// confirmation the user gets.
///
/// Null when the user simply closed the sheet — which is NOT nothing to the
/// caller: a cancel must not toast, and must not move the feed.
Future<ScanOutcome?> openScanSheet(
  BuildContext context, {
  required ScanPurpose purpose,
  required String userId,
  required String date,
}) async {
  final outcome = await showScanScreen(
    context,
    userId: userId,
    date: date,
    purpose: purpose,
  );
  if (outcome is ScanSaved && context.mounted) {
    HapticFeedback.mediumImpact();
    showTopToast(context, 'logging.scan.savedMeal'.tr());
  }
  return outcome;
}

/// "Log it again": re-stage a past cheat occasion's sliders (seeded with last
/// time's amounts) without re-running the estimator. The staged pending
/// surfaces as a seeded slider card via the awaited day refresh.
Future<void> repeatCheatOccasion(
  BuildContext context,
  WidgetRef ref, {
  required RecentCheatOccasion occasion,
  required String userId,
  required String date,
  required VoidCallback onStaged,
  required ValueChanged<bool> onStagingChange,
}) async {
  onStagingChange(true);
  try {
    await stageCheatRepeat(
      ref,
      userId: userId,
      sourceMealId: occasion.mealId,
      date: date,
    );
    onStaged();
  } catch (error) {
    // Cheat repeat is gated: a 402 is "not entitled", not an internal error.
    if (context.mounted && !handledFeatureLock(context, error)) {
      showTopToast(context, 'errors.internal'.tr());
    }
  } finally {
    if (context.mounted) onStagingChange(false);
  }
}
