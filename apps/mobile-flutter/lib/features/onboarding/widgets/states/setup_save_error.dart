import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../theme/kallo_theme.dart';

class SetupSaveError extends StatelessWidget {
  const SetupSaveError({
    super.key,
    required this.retrying,
    required this.onRetry,
  });

  final bool retrying;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp6),
      child: KalloSurfaceState(
        area: SurfaceArea.system,
        kind: SurfaceKind.error,
        title: tr('onboarding.setupSaveError.title'),
        subtitle: tr('onboarding.setupSaveError.body'),
        action: SizedBox(
          width: 160,
          child: KalloButton(
            variant: KalloButtonVariant.cta,
            title: tr('common.retry'),
            loading: retrying,
            onPressed: onRetry,
          ),
        ),
      ),
    );
  }
}
