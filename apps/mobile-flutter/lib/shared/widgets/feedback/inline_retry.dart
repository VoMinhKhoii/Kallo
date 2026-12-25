import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';

class InlineRetry extends StatelessWidget {
  const InlineRetry({
    super.key,
    required this.message,
    required this.onRetry,
    this.busy = false,
  });

  final String message;
  final VoidCallback onRetry;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final label = tr('common.retry');
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          liveRegion: true,
          child: Text(
            message,
            textAlign: TextAlign.center,
            style: dashBody(color: KalloColors.danger),
          ),
        ),
        Semantics(
          button: true,
          enabled: !busy,
          label: label,
          excludeSemantics: true,
          onTap: busy ? null : onRetry,
          child: CupertinoButton(
            minimumSize: const Size.square(KalloIcons.hit),
            padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp2),
            onPressed: busy ? null : onRetry,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Opacity(
                  opacity: busy ? 0 : 1,
                  child: Text(label, style: dashBody()),
                ),
                if (busy) const CupertinoActivityIndicator(radius: 8),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
