import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../../theme/kallo_theme.dart';
import '../../../logic/logging_spacing.dart';
import 'loading_skeletons.dart';

class FeedPlaceholder extends StatelessWidget {
  const FeedPlaceholder({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr('common.loading'),
    child: const SingleChildScrollView(
      physics: NeverScrollableScrollPhysics(),
      padding: EdgeInsets.symmetric(
        horizontal: KalloSpacing.sp3,
        vertical: LoggingSpacing.block,
      ),
      child: Column(
        spacing: LoggingSpacing.block,
        children: [MacroSummarySkeleton(), LoggingDaySkeleton()],
      ),
    ),
  );
}
