import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_theme.dart';
import '../skeleton.dart';

class TextBone extends StatelessWidget {
  const TextBone(
    this.style, {
    super.key,
    this.width,
    this.widthFactor,
    this.alignment = Alignment.centerLeft,
  });

  final TextStyle style;
  final double? width;
  final double? widthFactor;
  final Alignment alignment;

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.textScalerOf(context).scale(style.fontSize!);
    return SizedBox(
      height: (size * (style.height ?? 1.25)).roundToDouble(),
      child: Align(
        alignment: alignment,
        widthFactor: width == null ? null : 1,
        child: SkeletonBar(
          width: width,
          widthFactor: widthFactor,
          height: size * 0.75,
          radius: KalloRadii.pill,
        ),
      ),
    );
  }
}
