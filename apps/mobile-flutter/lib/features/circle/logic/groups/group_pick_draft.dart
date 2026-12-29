import 'package:flutter/widgets.dart';

import 'group_picks.dart';

class GroupPickDraft {
  final search = TextEditingController();
  final selected = <String>{};
  final actionsKey = GlobalKey();
  PickRejection? rejection;

  void toggle(String userId) =>
      selected.contains(userId)
          ? selected.remove(userId)
          : selected.add(userId);

  void clear() {
    selected.clear();
    search.clear();
    rejection = null;
  }

  void revealActions() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = actionsKey.currentContext;
      if (target == null || !target.mounted) return;
      Scrollable.ensureVisible(
        target,
        alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
      );
    });
  }

  void dispose() => search.dispose();
}
