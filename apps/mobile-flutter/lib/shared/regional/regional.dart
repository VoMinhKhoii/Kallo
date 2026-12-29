import 'package:flutter/widgets.dart';

import 'regions.dart';

export 'regional_dates.dart';

const List<int> kWeekStarts = [1, 0, 6];

class Regional {
  const Regional({
    required this.language,
    required this.monthFirst,
    required this.clock12,
    required this.weekStart,
  });

  factory Regional.resolve(
    String language, [
    String? country,
    int? weekStartsOn,
  ]) {
    final isVietnamese = language.startsWith('vi');
    final region =
        kRegions[country] ??
        kRegions.values.where((r) => r.code == country).firstOrNull ??
        (
          code: '',
          monthFirst: !isVietnamese,
          clock12: !isVietnamese,
          weekStart: 1,
        );
    return Regional(
      language: isVietnamese ? 'vi' : 'en',
      monthFirst: !isVietnamese && region.monthFirst,
      clock12: region.clock12,
      weekStart:
          kWeekStarts.contains(weekStartsOn) ? weekStartsOn! : region.weekStart,
    );
  }

  final String language;
  final bool monthFirst;
  final bool clock12;
  final int weekStart;

  bool get isVietnamese => language == 'vi';

  @override
  bool operator ==(Object other) =>
      other is Regional &&
      other.language == language &&
      other.monthFirst == monthFirst &&
      other.clock12 == clock12 &&
      other.weekStart == weekStart;

  @override
  int get hashCode => Object.hash(language, monthFirst, clock12, weekStart);
}

int? weekStartOverride(String? country, int? weekStartsOn) =>
    weekStartsOn == Regional.resolve('en', country).weekStart
        ? null
        : weekStartsOn;

class RegionalScope extends InheritedWidget {
  const RegionalScope({
    required this.country,
    this.weekStartsOn,
    required super.child,
    super.key,
  });

  final String? country;
  final int? weekStartsOn;

  @override
  bool updateShouldNotify(RegionalScope oldWidget) =>
      oldWidget.country != country || oldWidget.weekStartsOn != weekStartsOn;
}

extension RegionalContext on BuildContext {
  Regional get regional {
    final scope = dependOnInheritedWidgetOfExactType<RegionalScope>();
    return Regional.resolve(
      Localizations.maybeLocaleOf(this)?.languageCode ?? 'en',
      scope?.country,
      scope?.weekStartsOn,
    );
  }
}
