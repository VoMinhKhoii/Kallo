import 'package:flutter/widgets.dart';

import 'regions.dart';

export 'regional_dates.dart';

class Regional {
  const Regional({
    required this.language,
    required this.monthFirst,
    required this.clock12,
  });

  factory Regional.resolve(String language, [String? country]) {
    final isVietnamese = language.startsWith('vi');
    final region =
        kRegions[country] ??
        kRegions.values.where((r) => r.code == country).firstOrNull ??
        (code: '', monthFirst: !isVietnamese, clock12: !isVietnamese);
    return Regional(
      language: isVietnamese ? 'vi' : 'en',
      monthFirst: !isVietnamese && region.monthFirst,
      clock12: region.clock12,
    );
  }

  final String language;
  final bool monthFirst;
  final bool clock12;

  bool get isVietnamese => language == 'vi';

  @override
  bool operator ==(Object other) =>
      other is Regional &&
      other.language == language &&
      other.monthFirst == monthFirst &&
      other.clock12 == clock12;

  @override
  int get hashCode => Object.hash(language, monthFirst, clock12);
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
