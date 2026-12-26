import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../models/profile/heatmap.dart';
import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';

enum DayAnswer { fullyLogged, skip }

Future<DayAnswer?> askFullyLogged(BuildContext context, HeatmapCell day) async {
  const notice = 'logging.feedArea.partialDayNotice';
  const dialog = 'dashboard.adherenceHeatmap.dayDialog';
  final calories = formatCount((day.calories ?? 0).round(), localeOf(context));
  final everything = await showKalloChoice(
    context,
    title: tr('$notice.confirmTitle'),
    description:
        day.skipped
            ? tr('$notice.confirmBody', namedArgs: {'calories': calories})
            : tr('$dialog.askNote'),
    confirmLabel: tr('$notice.confirmAccept'),
    otherLabel: tr(day.skipped ? '$notice.confirmCancel' : '$dialog.skip'),
  );
  return switch (everything) {
    true => DayAnswer.fullyLogged,
    false when !day.skipped => DayAnswer.skip,
    _ => null,
  };
}
