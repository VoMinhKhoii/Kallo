import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../theme/kallo_theme.dart';

class InvitationSkeleton extends StatelessWidget {
  const InvitationSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('common.loading'),
      child: const SkeletonPulse(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SkeletonBar(width: 160, height: 14, radius: 7),
            SizedBox(height: KalloSpacing.sp3),
            SkeletonBar(width: 220, height: 32, radius: 10),
            SizedBox(height: KalloSpacing.sp8),
            SkeletonBar(height: 50, radius: 25),
          ],
        ),
      ),
    );
  }
}
