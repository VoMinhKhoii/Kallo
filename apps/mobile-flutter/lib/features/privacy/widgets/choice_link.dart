import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';

class ChoiceLink extends StatelessWidget {
  const ChoiceLink({super.key, required this.label, required this.onTap});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    link: true,
    label: label,
    enabled: onTap != null,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: KalloIcons.hit),
        child: Align(
          alignment: Alignment.centerLeft,
          widthFactor: 1,
          child: ExcludeSemantics(
            child: Text(
              label,
              style: dashMeta(color: kInk).copyWith(
                decoration: TextDecoration.underline,
                decorationColor: kInkMuted,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}
