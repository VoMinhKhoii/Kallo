import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../theme/calm_tokens.dart';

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
