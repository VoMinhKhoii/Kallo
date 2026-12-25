import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';

class ErrorNote extends StatelessWidget {
  const ErrorNote(this.message, {super.key, this.textAlign});

  final String message;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Text(
      message,
      textAlign: textAlign,
      style: dashMeta(color: KalloColors.danger),
    ),
  );
}
