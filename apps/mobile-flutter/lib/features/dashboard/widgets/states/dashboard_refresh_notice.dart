import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../shell/window/window_layout.dart';
import '../../../../theme/kallo_theme.dart';

class DashboardRefreshNotice extends StatelessWidget {
  const DashboardRefreshNotice({
    super.key,
    required this.busy,
    required this.onRetry,
  });

  final bool busy;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Align(
    alignment:
        WindowLayout.of(context).mirrored
            ? Alignment.centerRight
            : Alignment.centerLeft,
    heightFactor: 1,
    child: AdjacentRetry(
      message: tr('dashboard.refreshError'),
      busy: busy,
      padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp4),
      onRetry: onRetry,
    ),
  );
}
