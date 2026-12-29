import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../shell/window/window_layout.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';

/// The head of the code face: its title, then "we sent a code to" over the
/// address it went to. Centred beside a control column, as the email form's
/// heading is.
class EmailCodeHeading extends StatelessWidget {
  const EmailCodeHeading({super.key, required this.email});

  final String email;

  @override
  Widget build(BuildContext context) {
    final align =
        WindowLayout.of(context).hasControlColumn ? TextAlign.center : null;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(tr('auth.code.title'), textAlign: align, style: kPageTitle()),
        const SizedBox(height: KalloSpacing.sp2),
        Text(
          tr('auth.code.sentTo'),
          textAlign: align,
          style: dashBody(color: kInkMuted),
        ),
        const SizedBox(height: KalloSpacing.sp0_5),
        Text(email, textAlign: align, style: dashBody(weight: FontWeight.w500)),
      ],
    );
  }
}
