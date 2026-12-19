import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';

class IdentityLoadError extends StatelessWidget {
  const IdentityLoadError({
    super.key,
    required this.onRetry,
    this.busy = false,
  });

  final VoidCallback onRetry;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        child: KalloSurfaceState(
          area: SurfaceArea.system,
          kind: SurfaceKind.error,
          title: tr('settings.identity.loadError'),
          action: SizedBox(
            width: 160,
            child: KalloButton(
              variant: KalloButtonVariant.cta,
              title: tr('common.retry'),
              loading: busy,
              onPressed: onRetry,
            ),
          ),
        ),
      ),
    );
  }
}
