import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../auth_controls.dart' show kAuthFootnote;

/// A hairline rule with the word "or" set into it — the seam between the email
/// form and the two social options under it.
class OrRule extends StatelessWidget {
  const OrRule({super.key});

  @override
  Widget build(BuildContext context) {
    final line = Expanded(child: Divider(color: KalloColors.border, height: 1));
    return Row(
      children: [
        line,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
          child: Text(
            tr('auth.email.or'),
            style: dashMeta().copyWith(fontSize: kAuthFootnote),
          ),
        ),
        line,
      ],
    );
  }
}
