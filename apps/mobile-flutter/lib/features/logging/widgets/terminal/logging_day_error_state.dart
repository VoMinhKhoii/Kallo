import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../theme/kallo_theme.dart';

/// The logging feed when a day will not load: the tangled otter, the reason,
/// and one retry. No red — retrying a fetch is not a destruction, so the
/// affordance is the black `cta` every surface state gives its one action,
/// the one sanctioned use of that tier outside auth and the paywall.
class LoggingDayErrorState extends StatelessWidget {
  const LoggingDayErrorState({
    super.key,
    required this.onRetry,
    this.busy = false,
    this.tight = false,
  });
  final VoidCallback onRetry;
  final bool busy;
  final bool tight;

  @override
  Widget build(BuildContext context) {
    final keyboardOpen = tight && MediaQuery.viewInsetsOf(context).bottom > 0;
    return Center(
      child: Padding(
        padding: EdgeInsets.all(tight ? 0 : KalloSpacing.sp6),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 448), // max-w-md
          child: KalloSurfaceState(
            area: SurfaceArea.logging,
            kind: SurfaceKind.error,
            illustrationHeight: keyboardOpen ? 64 : null,
            minHeight: keyboardOpen ? 0 : null,
            title: tr('logging.feedArea.loadErrorTitle'),
            subtitle: tr('logging.feedArea.loadErrorDescription'),
            action: KalloButton(
              variant: KalloButtonVariant.cta,
              title: tr('logging.feedArea.retryDay'),
              loading: busy,
              onPressed: onRetry,
            ),
          ),
        ),
      ),
    );
  }
}
