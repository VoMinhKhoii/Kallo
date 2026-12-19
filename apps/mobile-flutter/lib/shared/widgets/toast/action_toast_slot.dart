import 'package:flutter/widgets.dart';

import '../../../theme/kallo_motion.dart';
import '../surface/measured_height.dart';
import 'action_toast_room.dart';

class ActionToastSlot extends StatefulWidget {
  const ActionToastSlot({super.key, required this.child});

  final Widget child;

  @override
  State<ActionToastSlot> createState() => _ActionToastSlotState();
}

class _ActionToastSlotState extends State<ActionToastSlot> {
  @override
  void dispose() {
    actionToastRoom.releaseOnDispose(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: actionToastRoom,
    builder:
        (_, child) => AnimatedPadding(
          duration: KalloMotion.banner,
          curve: KalloEase.enter,
          padding: EdgeInsets.only(top: actionToastRoom.heightAbove(this)),
          child: child,
        ),
    child: MeasuredHeight(
      onChanged: (height) => actionToastRoom.claim(this, height),
      child: widget.child,
    ),
  );
}
