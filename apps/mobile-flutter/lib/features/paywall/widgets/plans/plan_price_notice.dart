import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/inline_retry.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

class PlanPriceNotice extends StatelessWidget {
  const PlanPriceNotice.checking({super.key})
    : onRetry = null,
      retrying = false;

  const PlanPriceNotice.failed({
    required VoidCallback this.onRetry,
    required this.retrying,
    super.key,
  });

  final VoidCallback? onRetry;
  final bool retrying;

  @override
  Widget build(BuildContext context) {
    final onRetry = this.onRetry;
    return Padding(
      padding: const EdgeInsets.only(bottom: KalloSpacing.sp2),
      child:
          onRetry == null
              ? Semantics(
                liveRegion: true,
                child: Text(
                  tr('paywall.checkingPlan'),
                  style: dashMeta(color: kInkMuted),
                  textAlign: TextAlign.center,
                ),
              )
              : InlineRetry(
                message: tr('paywall.pricesFailed'),
                busy: retrying,
                onRetry: onRetry,
              ),
    );
  }
}
