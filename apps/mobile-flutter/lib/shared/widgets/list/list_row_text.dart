import 'package:flutter/material.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';

class ListRowText extends StatelessWidget {
  const ListRowText({
    super.key,
    this.label,
    this.labelTrailing,
    this.subline,
    this.sublineColor,
    this.status,
    required this.ink,
    required this.selected,
  });

  final String? label;
  final Widget? labelTrailing;
  final String? subline;
  final Color? sublineColor;
  final Widget? status;
  final Color ink;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final label = this.label;
    final subline = this.subline;
    final status = this.status;
    final title =
        label == null
            ? null
            : Text(
              label,
              style: dashBody(color: ink).copyWith(
                fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
              ),
            );
    return Padding(
      padding: EdgeInsets.only(
        top: label == null ? 0 : KalloSpacing.sp2,
        bottom: status == null ? KalloSpacing.sp2 : 0,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title != null && labelTrailing != null)
            Row(
              children: [
                Expanded(child: title),
                const SizedBox(width: KalloSpacing.sp2),
                labelTrailing!,
              ],
            )
          else if (title != null)
            title,
          if (status != null)
            status
          else if (subline != null) ...[
            const SizedBox(height: KalloSpacing.sp1),
            Text(
              subline,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: dashMeta(color: sublineColor),
            ),
          ],
        ],
      ),
    );
  }
}
