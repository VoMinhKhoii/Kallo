import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';

class ComposerCardSurface extends StatelessWidget {
  const ComposerCardSurface({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    clipBehavior: Clip.antiAlias,
    decoration: BoxDecoration(
      color: KalloColors.elev,
      borderRadius: BorderRadius.circular(KalloRadii.input),
    ),
    child: child,
  );
}
