import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';

class PickCheck extends StatelessWidget {
  const PickCheck({required this.selected, super.key});

  final bool selected;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: KalloMotion.press,
    width: 24,
    height: 24,
    decoration: BoxDecoration(
      color: selected ? kInk : null,
      shape: BoxShape.circle,
      border:
          selected ? null : Border.all(color: KalloColors.border, width: 1.5),
    ),
    child:
        selected
            ? Icon(
              LucideIcons.check300,
              size: KalloIcons.data,
              color: KalloColors.elev,
            )
            : null,
  );
}
