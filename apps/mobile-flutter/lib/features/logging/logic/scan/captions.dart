import 'package:easy_localization/easy_localization.dart';

import '../../../../models/nutrition_label.dart';
import '../serving_ladder.dart';
import 'amount.dart';
import 'food.dart';

/// Under a result's name: the brand, or that the numbers are the label's.
/// Shared by the result and its other nutrients, which keep the same header.
String? scanFoodSubtitle(ScanFood food) =>
    food.source == ScanFoodSource.label
        ? switch (food.origin) {
          LabelOrigin.label => 'logging.scan.fromLabel',
          LabelOrigin.menu => 'logging.scan.fromMenu',
          LabelOrigin.estimate => 'logging.scan.estimated',
        }.tr()
        : food.brand;

/// What the nutrients shown are for: "In 2 servings · 200 ml", "In 250 ml".
String scanAmountCaption(
  ScanFood food,
  ScanAmount amount,
  double resolved, {
  String locale = 'en',
}) {
  final unit = food.unit;
  String withSize(double n, String wordKey) {
    final label =
        '${formatServingValue(n, locale)} ${wordKey.plural(servingPluralCount(n))}';
    return unit == 'serving' ? label : '$label · ${formatSize(resolved, unit)}';
  }

  final text = switch (amount.portion) {
    ScanPortion.serving => withSize(
      amount.servings,
      'logging.scan.servingWord',
    ),
    ScanPortion.pack => withSize(amount.packs, 'logging.scan.packWord'),
    ScanPortion.custom => formatSize(resolved, unit),
  };
  return 'logging.scan.inAmount'.tr(namedArgs: {'amount': text});
}
