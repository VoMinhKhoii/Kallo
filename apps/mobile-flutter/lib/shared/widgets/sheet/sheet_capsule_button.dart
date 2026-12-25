import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import 'sheet_circle_button.dart';

/// A sheet header's text action ("Edit", "Done", "Enter manually"): a grey
/// capsule the height of [SheetCircleButton], so both header controls share
/// one line and one curve with the sheet's corner.
///
/// The capsule's TRAILING edge sits on the content line; the 44pt target
/// grows inward and vertically around it, never pushing it off that line.
class SheetCapsuleButton extends StatelessWidget {
  const SheetCapsuleButton({
    super.key,
    required this.label,
    required this.onTap,
    this.icon,
    this.busy = false,
  });

  final String label;
  final bool busy;

  /// A leading glyph, for an action a word alone undersells (the pencil on
  /// "Enter manually").
  final IconData? icon;

  /// Null renders the capsule dimmed and inert.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = onTap == null ? KalloColors.textMuted : kInk;
    return CupertinoButton(
      onPressed: busy ? null : onTap,
      padding: EdgeInsets.zero,
      minimumSize: const Size.square(KalloIcons.hit),
      child: SizedBox(
        height: KalloIcons.hit,
        child: Align(
          alignment: AlignmentDirectional.centerEnd,
          widthFactor: 1,
          child: Container(
            height: SheetCircleButton.size,
            padding: EdgeInsetsDirectional.only(
              start: icon == null ? KalloSpacing.sp4 : KalloSpacing.sp3,
              end: KalloSpacing.sp4,
            ),
            decoration: ShapeDecoration(
              color: kTrack,
              shape: const StadiumBorder(),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  Icon(icon, size: KalloIcons.tertiary, color: color),
                  const SizedBox(width: 6),
                ],
                if (busy)
                  Semantics(
                    label: label,
                    value: 'common.loading'.tr(),
                    liveRegion: true,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        Opacity(
                          opacity: 0,
                          child: Text(label, style: kButtonLabel(color: color)),
                        ),
                        CupertinoActivityIndicator(radius: 9, color: color),
                      ],
                    ),
                  )
                else
                  Text(label, style: kButtonLabel(color: color)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
