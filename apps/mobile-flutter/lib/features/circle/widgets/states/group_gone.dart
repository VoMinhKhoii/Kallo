import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_button.dart';

class GroupGone extends StatelessWidget {
  const GroupGone({required this.onBack, super.key});

  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) => KalloSurfaceState(
    area: SurfaceArea.circle,
    kind: SurfaceKind.empty,
    title: tr('groups.page.groupGone'),
    action: KalloButton(
      title: tr('groups.page.backToCircle'),
      variant: KalloButtonVariant.cta,
      onPressed: onBack,
    ),
  );
}
