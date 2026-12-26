import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../shared/widgets/sheet/sheet_capsule_button.dart';
import '../../../../theme/calm_tokens.dart';

class AwaitingDayHeader extends StatelessWidget {
  const AwaitingDayHeader({
    super.key,
    required this.title,
    required this.pending,
    required this.onSkip,
  });

  final String title;
  final bool pending;
  final VoidCallback onSkip;

  @override
  Widget build(BuildContext context) => KalloSheetHeader(
    titleWidget: FittedBox(
      fit: BoxFit.scaleDown,
      child: Text(title, maxLines: 1, style: kSheetTitle()),
    ),
    closeEnabled: !pending,
    trailing: SheetCapsuleButton(
      label: tr('dashboard.adherenceHeatmap.dayDialog.skip'),
      onTap: pending ? null : onSkip,
    ),
  );
}

class AwaitingDayNote extends StatelessWidget {
  const AwaitingDayNote({super.key, required this.calories});

  final double? calories;

  @override
  Widget build(BuildContext context) => Text(
    'logging.feedArea.partialDayNotice.confirmBody'.tr(
      namedArgs: {
        'calories': formatCount((calories ?? 0).round(), localeOf(context)),
      },
    ),
    style: dashMeta(color: kInkMuted),
  );
}
