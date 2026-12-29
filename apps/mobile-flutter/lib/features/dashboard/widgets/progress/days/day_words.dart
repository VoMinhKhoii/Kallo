import 'package:easy_localization/easy_localization.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../logging/logic/format.dart';
import '../../../logic/progress/progress_day.dart';

String spokenDay(DateTime date, ProgressDay? day, Regional regional) {
  const words = 'dashboard.progressView';
  final mark = day?.mark;
  return [
    regional.fullDay(date),
    if (day != null && day.isToday) tr('dashboard.today'),
    if (mark != null) tr('$words.marks.${mark.name}'),
    if (day != null && day.readable)
      fmtKcal(day.cell.calories, locale: regional.language),
    if (day != null && day.skipped) tr('dashboard.adherenceHeatmap.skipped'),
    if (day != null && !day.logged) tr('dashboard.adherenceHeatmap.notLogged'),
    if (day != null && day.waiting) tr('$words.needsConfirming'),
  ].join(', ');
}
