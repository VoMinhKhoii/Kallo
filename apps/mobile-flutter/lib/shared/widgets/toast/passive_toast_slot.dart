import 'package:flutter/widgets.dart';

import '../../../theme/kallo_motion.dart';
import 'action_toast_room.dart';

class PassiveToastSlot extends StatelessWidget {
  const PassiveToastSlot({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: ListenableBuilder(
      listenable: actionToastRoom,
      builder:
          (_, child) => AnimatedPadding(
            duration: KalloMotion.banner,
            curve: KalloEase.enter,
            padding: EdgeInsets.only(top: actionToastRoom.height),
            child: child,
          ),
      child: child,
    ),
  );
}
