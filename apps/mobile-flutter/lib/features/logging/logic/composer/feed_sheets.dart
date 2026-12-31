import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/logging/scan_outcome.dart';
import '../../widgets/composer/meal_input.dart';
import '../../widgets/relog/mention_text_controller.dart';
import '../../widgets/sheets/manual/manual_log_sheet.dart';
import '../meal_log_mode.dart';
import '../relog/scan_purpose.dart';
import '../relog/scanned_pick.dart';
import 'composer_actions.dart';
import 'composer_modes.dart';

/// The sheets the feed composer can open over itself.
///
/// Both open OVER the feed: there is no sheet of ours in the way. The dashboard's
/// quick-log sheet cannot do this — a sheet must not stack on a sheet, so it
/// closes itself and hands the launch back to the surface underneath.
class FeedSheets {
  const FeedSheets({
    required this.context,
    required this.userId,
    required this.date,
    required this.mode,
    required this.focusComposer,
    required this.composer,
    required this.onLogged,
  });

  final BuildContext context;
  final String userId;
  final String date;

  final MealLogMode mode;

  /// Put the caret back in the composer. Two callers: a scan that gave up on
  /// the product hands the user the keyboard instead, and a scan that DID come
  /// back as a pick hands it back too — the sentence is half-typed and the
  /// sheet took the keyboard away to open the camera.
  final VoidCallback focusComposer;

  /// Where a scanned product lands when the COMPOSER asked for the scan.
  final MentionTextEditingController composer;

  /// A sheet WROTE a meal: bring it into view, as a send does. Not fired for a
  /// sheet the user simply closed — a cancel must move nothing.
  final VoidCallback onLogged;

  ComposerModes watchModes(
    WidgetRef ref,
    MealInputController input,
    String Function() currentDate,
  ) => watchComposerModes(
    ref,
    onManual: openManual,
    onScan: openBarcode,
    onVoice: () => input.dictate(userId, current: () => currentDate() == date),
  );

  Future<void> openManual() =>
      showManualLogSheet(context, userId: userId, date: date);

  Future<void> openBarcode() async {
    final addToDraft =
        mode == MealLogMode.normal && composer.text.trim().isNotEmpty;
    final outcome = await openScanSheet(
      context,
      purpose: addToDraft ? ScanPurpose.pick : ScanPurpose.log,
      userId: userId,
      date: date,
    );
    // The nutrition-LABEL branch inside the same sheet still writes a meal —
    // there is no reference to hand back for a photographed table — so that
    // one lands in the feed and wants carrying into view.
    if (outcome is ScanSaved) return onLogged();
    if (outcome is ScanPicked && context.mounted) {
      // The keyboard left with the camera. A pick lands mid-sentence, so the
      // caret has to come back with it or the user taps the field to carry on
      // typing the half-written meal they were already writing.
      if (stageScannedPick(context, composer, outcome)) focusComposer();
    }
  }
}
