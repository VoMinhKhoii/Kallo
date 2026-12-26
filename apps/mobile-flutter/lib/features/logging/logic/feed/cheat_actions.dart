import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/logging/cheat.dart';
import '../composer/composer_actions.dart';

/// Rebuilt every frame like its [FeedConfirmActions] / [FeedMealActions]
/// siblings, so the day and the mode it acts on are always the ones on screen.
/// The one thing it must NOT capture is the repeat guard: a double tap beats
/// the rebuild, so [isStaging] reads the flag live.
class FeedCheatActions {
  const FeedCheatActions({
    required this.context,
    required this.ref,
    required this.userId,
    required this.date,
    required this.isStaging,
    required this.onStagingChange,
    required this.onStaged,
  });

  final BuildContext context;
  final WidgetRef ref;
  final String userId;
  final String date;

  /// Is a "log it again" already in flight? Read at tap time, never captured.
  final bool Function() isStaging;

  final ValueChanged<bool> onStagingChange;

  /// A repeat landed — bring its card into view.
  final VoidCallback onStaged;

  /// "Log it again" — one re-stage at a time; the chips are disabled while it
  /// runs, and this guard covers a double tap that beats the rebuild.
  Future<void> repeat(RecentCheatOccasion occasion) async {
    if (isStaging()) return;
    await repeatCheatOccasion(
      context,
      ref,
      occasion: occasion,
      userId: userId,
      date: date,
      onStaged: onStaged,
      onStagingChange: onStagingChange,
    );
  }
}
