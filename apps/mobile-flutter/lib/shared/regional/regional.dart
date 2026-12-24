import 'package:flutter/widgets.dart';

import 'regions.dart';

export 'regional_dates.dart';

class Regional {
  const Regional({
    required this.isVietnamese,
    required this.monthFirst,
    required this.clock12,
  });

  factory Regional.resolve(String language, [String? country]) {
    final isVietnamese = language.startsWith('vi');
    final region =
        kRegions[country] ??
        (monthFirst: !isVietnamese, clock12: !isVietnamese);
    return Regional(
      isVietnamese: isVietnamese,
      monthFirst: !isVietnamese && region.monthFirst,
      clock12: region.clock12,
    );
  }

  final bool isVietnamese;
  final bool monthFirst;
  final bool clock12;

  @override
  bool operator ==(Object other) =>
      other is Regional &&
      other.isVietnamese == isVietnamese &&
      other.monthFirst == monthFirst &&
      other.clock12 == clock12;

  @override
  int get hashCode => Object.hash(isVietnamese, monthFirst, clock12);
}

class RegionalScope extends InheritedWidget {
  const RegionalScope({required this.country, required super.child, super.key});

  final String? country;

  @override
  bool updateShouldNotify(RegionalScope oldWidget) =>
      oldWidget.country != country;
}

extension RegionalContext on BuildContext {
  Regional get regional => Regional.resolve(
    Localizations.maybeLocaleOf(this)?.languageCode ?? 'en',
    dependOnInheritedWidgetOfExactType<RegionalScope>()?.country,
  );
}
