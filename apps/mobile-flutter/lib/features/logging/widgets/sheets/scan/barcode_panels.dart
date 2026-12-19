import 'package:easy_localization/easy_localization.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../shared/data/surface_cast.dart';
import '../../../data/barcode_providers.dart';
import '../../../logic/scan/food.dart';
import 'camera/mode_chip.dart';
import 'miss_page.dart';
import 'panel/page_stack.dart';
import 'panel/state_panel.dart';
import 'panel/type_barcode.dart';
import 'result_page.dart';
import 'screen.dart';

ScanSheetPage? barcodeScanPanel(ScanScreenState s, BarcodeFlowState barcode) {
  final product = barcode.product;
  if (product != null &&
      (barcode.phase == BarcodeFlowPhase.product ||
          barcode.phase == BarcodeFlowPhase.saving)) {
    return scanResultPage(
      s,
      ScanFood.fromBarcode(product),
      key: 'barcode-${product.barcode}',
    );
  }
  if (s.typing) return _typing(s, barcode);
  if (barcode.phase != BarcodeFlowPhase.scanning || barcode.errorKey == null) {
    return null;
  }
  if (barcode.isNotFound) return _notFound(s, barcode);
  final scanAgain = ScanStateAction(
    label: 'logging.scan.scanAgain'.tr(),
    icon: LucideIcons.scanBarcode300,
    onTap: s.resumeScanning,
  );
  return scanMissPage(
    s,
    key: 'barcode-error',
    kind: SurfaceKind.error,
    title: 'logging.scan.lookupFailedTitle'.tr(),
    message: barcode.errorKey!.tr(),
    actions: [
      if (barcode.isTransient && barcode.lastBarcode != null)
        ScanStateAction(
          label: 'logging.scan.tryAgain'.tr(),
          icon: LucideIcons.rotateCcw300,
          onTap: s.retryLookup,
        ),
      scanAgain,
    ],
  );
}

ScanSheetPage _typing(ScanScreenState s, BarcodeFlowState barcode) {
  final error =
      barcode.phase == BarcodeFlowPhase.scanning && !barcode.isNotFound
          ? barcode.errorKey
          : null;
  return scanPage(
    'typing',
    TypeBarcodePanel(
      onBack: s.leaveTyping,
      onLookUp: s.lookUpTyped,
      onEdited: s.editTyped,
      searching: barcode.phase == BarcodeFlowPhase.searching,
      errorText:
          error == null
              ? null
              : barcode.isTransient
              ? 'logging.scan.lookupFailedTyped'.tr()
              : error.tr(),
    ),
  );
}

ScanSheetPage _notFound(ScanScreenState s, BarcodeFlowState barcode) {
  final locked = s.premiumLocked;
  final scanLabel = ScanStateAction(
    label: 'logging.scan.scanLabel'.tr(),
    icon: locked ? LucideIcons.lock300 : LucideIcons.scanText300,
    onTap: s.gated(() => s.switchMode(ScanType.label)),
  );
  final scanAgain = ScanStateAction(
    label: 'logging.scan.scanAgain'.tr(),
    icon: LucideIcons.scanBarcode300,
    onTap: s.resumeScanning,
  );
  return scanMissPage(
    s,
    key: 'not-found',
    kind: SurfaceKind.empty,
    title: 'logging.scan.notFoundTitle'.tr(),
    message: 'logging.scan.notFoundBody'.tr(
      namedArgs: {'code': barcode.lastBarcode ?? ''},
    ),
    actions: locked ? [scanAgain, scanLabel] : [scanLabel, scanAgain],
  );
}
