import 'package:flutter/material.dart';

import '../../../../theme/kallo_motion.dart';

/// Hides a note while the keyboard is up, and unfolds it when it drops.
///
/// The composer's field is the part of the logging screen that gives when
/// height runs short, and with a keyboard up height always runs short: the
/// under-logged notes (the yesterday prompt above the feed, the day note inside
/// the composer card) are fixed-height, so on a small or zoomed screen they
/// left the field 0pt tall and the user typed blind (Android 384×836dp, iPhone
/// SE, iPhone 17 Pro at larger text). A note asks the user to type the missing
/// meal; once they are typing it has done its job, so the note is what yields.
///
/// Reads `viewInsets` here rather than in the caller: iOS ramps the inset
/// every frame, and this way only this box rebuilds on each frame, not the
/// screen or the composer around it.
class HiddenWhileTyping extends StatefulWidget {
  const HiddenWhileTyping({super.key, required this.child});

  final Widget child;

  @override
  State<HiddenWhileTyping> createState() => _HiddenWhileTypingState();
}

class _HiddenWhileTypingState extends State<HiddenWhileTyping>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: KalloMotion.quick,
    value: 1,
  );
  late final Animation<double> _size = CurvedAnimation(
    parent: _controller,
    curve: KalloEase.standard,
  );
  bool _typing = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final typing = MediaQuery.viewInsetsOf(context).bottom > 0;
    if (typing == _typing) return;
    _typing = typing;
    // Gone on the keyboard's first frame, not folded over the next few: the
    // keyboard takes its room at once, so a note still half-folded pushes the
    // card's action row out past its bottom edge. It unfolds on the way back,
    // when the keyboard has already given the room back; the size transition
    // clips while it grows, so it never spills over the feed beneath it.
    if (typing) {
      _controller.value = 0;
    } else {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Offstage keeps the note mounted (no refetch, no lost state) but takes it
    // out of layout, paint, hit testing and the accessibility tree.
    return Offstage(
      offstage: _typing,
      child: SizeTransition(
        sizeFactor: _size,
        alignment: Alignment.topCenter,
        child: widget.child,
      ),
    );
  }
}
