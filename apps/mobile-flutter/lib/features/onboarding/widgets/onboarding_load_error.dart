import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../shared/data/surface_cast.dart';
import '../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';

class OnboardingLoadError extends StatelessWidget {
  const OnboardingLoadError({
    super.key,
    required this.retrying,
    required this.onRetry,
    this.onClose,
  });

  final bool retrying;
  final VoidCallback onRetry;
  final VoidCallback? onClose;

  @override
  Widget build(BuildContext context) {
    final close = onClose;
    return ColoredBox(
      color: kPage,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(KalloSpacing.sp3),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: Center(
                  child: SingleChildScrollView(
                    child: KalloSurfaceState(
                      area: SurfaceArea.system,
                      kind: SurfaceKind.error,
                      title: tr('onboarding.loadError.title'),
                      subtitle: tr('onboarding.loadError.body'),
                      action: KalloButton(
                        variant: KalloButtonVariant.cta,
                        title: tr('common.retry'),
                        loading: retrying,
                        onPressed: onRetry,
                      ),
                    ),
                  ),
                ),
              ),
              if (close != null)
                KalloButton(
                  variant: KalloButtonVariant.ghost,
                  title: tr('common.close'),
                  onPressed: close,
                ),
            ],
          ),
        ),
      ),
    );
  }
}
