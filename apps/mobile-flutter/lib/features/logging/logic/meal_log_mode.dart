import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart' show IconData, TargetPlatform;
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../models/logging/cheat.dart';

/// How a meal gets logged. `normal` = describe it in words (AI); `cheat` = the
/// slider-estimate flow for hard-to-count occasions; `manual` = search foods +
/// grams; `barcode` = scan a packaged product, by its barcode OR by the
/// nutrition table printed on it (one sheet, two scanners — see
/// `scan_sheet.dart`). The enum value keeps its original name because it is
/// persisted composer state and read by every entry point.
///
/// Lives in `logic/` rather than beside the picker sheet because the persistent
/// half of it is app state (`mealLogModeProvider`), and the data layer must not
/// have to import a widget to name it.
enum MealLogMode { normal, cheat, manual, barcode }

/// Single source of truth for whether barcode logging is offered: the two
/// phone platforms, where `camera` and `mobile_scanner` both run. It was
/// iOS-only until 2026-11-27, which left Android users with three modes and
/// no way to scan. Every entry point (the + menu's row, the composer's camera)
/// gates on this so they can't drift apart.
bool get isBarcodeLoggingSupported =>
    defaultTargetPlatform == TargetPlatform.iOS ||
    defaultTargetPlatform == TargetPlatform.android;

IconData mealModeIcon(MealLogMode mode) => switch (mode) {
  MealLogMode.normal => LucideIcons.zap300, // lightning
  MealLogMode.cheat => LucideIcons.pizza300,
  MealLogMode.manual => LucideIcons.pencil300,
  MealLogMode.barcode => LucideIcons.camera300,
};

String mealModeLabel(MealLogMode mode) => switch (mode) {
  MealLogMode.normal => 'logging.modeSelector.normal'.tr(),
  MealLogMode.cheat => 'logging.modeSelector.cheat'.tr(),
  MealLogMode.manual => 'logging.modeSelector.manual'.tr(),
  MealLogMode.barcode => 'logging.modeSelector.barcode'.tr(),
};

String mealModeDescription(MealLogMode mode) => switch (mode) {
  MealLogMode.normal => 'logging.modeSelector.normalDesc'.tr(),
  MealLogMode.cheat => 'logging.modeSelector.cheatDesc'.tr(),
  MealLogMode.manual => 'logging.modeSelector.manualDesc'.tr(),
  MealLogMode.barcode => 'logging.modeSelector.barcodeDesc'.tr(),
};

String cheatIntensityLabel(CheatIntensity intensity) =>
    'logging.cheatIntensity.${intensity.name}'.tr();
