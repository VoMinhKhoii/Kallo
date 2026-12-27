import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/dialog/kallo_confirm.dart';

enum DayAnswer { fullyLogged, skip }

Future<DayAnswer?> askFullyLogged(BuildContext context) async {
  const notice = 'logging.feedArea.partialDayNotice';
  const dialog = 'dashboard.adherenceHeatmap.dayDialog';
  final everything = await showKalloChoice(
    context,
    title: tr('$notice.confirmTitle'),
    description: tr('$dialog.askNote'),
    confirmLabel: tr('$notice.confirmAccept'),
    otherLabel: tr('$dialog.skip'),
  );
  return switch (everything) {
    true => DayAnswer.fullyLogged,
    false => DayAnswer.skip,
    null => null,
  };
}
