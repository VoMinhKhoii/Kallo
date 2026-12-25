import 'package:flutter/widgets.dart';

import '../../../../../shared/data/surface_cast.dart';
import 'panel/page_stack.dart';
import 'panel/state_panel.dart';
import 'screen.dart';

ScanSheetPage scanPage(String key, Widget child) =>
    ScanSheetPage(key: ValueKey(key), level: 0, child: child);

ScanSheetPage scanMissPage(
  ScanScreenState s, {
  required String key,
  required SurfaceKind kind,
  required String title,
  required String message,
  required List<ScanStateAction> actions,
}) => scanPage(
  key,
  ScanStatePanel(
    kind: kind,
    title: title,
    message: message,
    actions: actions,
    onClose: s.resumeScanning,
    onEnterManually: s.gated(s.enterManually),
    enterManuallyLocked: s.premiumLocked,
  ),
);
