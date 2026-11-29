import 'package:flutter/material.dart';

import '../../../../theme/kallo_motion.dart';

/// Hides an under-logged-day note while the on-screen keyboard is up, and
/// unfolds it when the keyboard drops.
///
/// The composer's field is the part of the logging screen that gives when
/// height runs short, and with a keyboard up height always runs short: the
/// under-logged notes (the yesterday prompt above the feed, the day note inside
/// the composer card) are fixed-height, so on a small or zoomed screen they
/// left the field 0pt tall and the user typed blind (Android 384×836dp, iPhone
/// SE, iPhone 17 Pro at larger text). A note asks the user to type the missing
/// meal; once they are typing it has done its job, so the note is what yields.
///
/// The signal is the keyboard's inset, so a hardware keyboard (inset 0) leaves
/// the note in place. Reads it here rather than in the caller: iOS ramps the
/// inset every frame, and this way only this box rebuilds on each frame.
class HiddenWhileKeyboardUp extends StatelessWidget {
  const HiddenWhileKeyboardUp({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final keyboardUp = MediaQuery.viewInsetsOf(context).bottom > 0;
    // Offstage on the keyboard's first frame, not folded over the next few: the
    // keyboard takes its room at once, so a note still half-folded pushes the
    // card's action row out past its bottom edge. Offstage keeps the note
    // mounted but out of layout, paint, hit testing and semantics. On the way
    // back the keyboard has already given the room back, so the note unfolds;
    // the clip keeps it from spilling over the feed while it grows.
    return Offstage(
      offstage: keyboardUp,
      child: ClipRect(
        child: AnimatedAlign(
          alignment: Alignment.topCenter,
          heightFactor: keyboardUp ? 0 : 1,
          duration: keyboardUp ? Duration.zero : KalloMotion.quick,
          curve: KalloEase.standard,
          child: child,
        ),
      ),
    );
  }
}
