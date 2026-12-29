import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';

class AdjacentRetry extends StatelessWidget {
  const AdjacentRetry({
    super.key,
    required this.message,
    required this.onRetry,
    this.busy = false,
    this.action,
    this.foreground,
    this.padding = EdgeInsets.zero,
  });

  final String message;
  final VoidCallback onRetry;
  final bool busy;
  final String? action;
  final Color? foreground;
  final EdgeInsets padding;

  static const double _spaceAdvance = 0.23 * kDashMetaSize;

  @override
  Widget build(BuildContext context) {
    final label = action ?? tr('common.retry');
    final ink = foreground ?? kInk;
    final onPressed = busy ? null : onRetry;
    return Semantics(
      container: true,
      liveRegion: true,
      button: true,
      enabled: !busy,
      label: '$message $label',
      excludeSemantics: true,
      onTap: onPressed,
      child: CupertinoButton(
        minimumSize: const Size.square(KalloIcons.hit),
        padding: padding,
        alignment: AlignmentDirectional.centerStart,
        onPressed: onPressed,
        child: Text.rich(
          TextSpan(
            style: dashMeta(color: foreground ?? KalloColors.danger),
            children: [
              TextSpan(text: message),
              const TextSpan(
                text: ' ',
                style: TextStyle(
                  letterSpacing: KalloSpacing.sp2 - _spaceAdvance,
                ),
              ),
              WidgetSpan(
                alignment: PlaceholderAlignment.baseline,
                baseline: TextBaseline.alphabetic,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    Opacity(
                      opacity: busy ? 0 : 1,
                      child: Text(
                        label,
                        softWrap: false,
                        textScaler: TextScaler.noScaling,
                        style: dashMeta(
                          color: ink,
                          weight: FontWeight.w600,
                        ).copyWith(
                          decoration: TextDecoration.underline,
                          decorationColor: ink,
                        ),
                      ),
                    ),
                    if (busy) CupertinoActivityIndicator(radius: 8, color: ink),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
