/// What a heatmap day says about itself: its date and kcal, then what kind of
/// day it was ("On target", "Cheat day") — a name, no percentage.
///
/// Twin of web `components/dashboard/heatmap-day/heatmap-day-label.tsx`.
library;

import 'package:easy_localization/easy_localization.dart';

import '../../../models/profile/heatmap.dart';
import '../../logging/logic/format.dart';
import 'heatmap_colors.dart';
import '../../../shared/regional/regional.dart';

/// "Tue, Oct 20 · 1,240 kcal" — kcal only when something was logged.
String heatmapDayHeading(HeatmapCell cell, String locale, Regional regional) {
  final day = regional.day(DateTime.parse(cell.date));
  final calories = cell.calories;
  if (calories == null) return day;
  return '$day · ${fmtKcal(calories, locale: locale)}';
}

String heatmapDayStatus(HeatmapCell cell) {
  switch (cell.status) {
    case HeatmapCellStatus.future:
      return tr('dashboard.adherenceHeatmap.future');
    case HeatmapCellStatus.outside:
      return tr('dashboard.adherenceHeatmap.outside');
    case HeatmapCellStatus.partial:
      return tr('dashboard.adherenceHeatmap.partial');
    case HeatmapCellStatus.unlogged:
      return tr('dashboard.adherenceHeatmap.notLogged');
    case HeatmapCellStatus.logged:
      if (cell.ratio == null) {
        return tr('dashboard.adherenceHeatmap.notLogged');
      }
      if (cell.hasCheatMeal) {
        return tr('dashboard.adherenceHeatmap.cheatDay');
      }
      return tr(
        'dashboard.adherenceHeatmap.${heatmapTierFor(cell.ratio).name}',
      );
  }
}
