import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';

/// A week chevron beside the pane's title: a 20pt glyph in a 44pt target,
/// dimmed and inert when there is no week that way.
class LogWeekChevron extends StatelessWidget {
  const LogWeekChevron({
    super.key,
    required this.icon,
    required this.label,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    enabled: onTap != null,
    label: label,
    excludeSemantics: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap:
          onTap == null
              ? null
              : () {
                HapticFeedback.selectionClick();
                onTap!();
              },
      child: SizedBox(
        width: 44,
        height: 44,
        child: Icon(
          icon,
          size: KalloIcons.tertiary,
          color: onTap == null ? KalloColors.stone50 : KalloColors.text,
        ),
      ),
    ),
  );
}
