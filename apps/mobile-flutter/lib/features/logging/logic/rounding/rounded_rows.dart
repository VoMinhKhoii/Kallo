import '../../../../models/logging/meal.dart';
import '../../data/logging_models.dart';

const double _snap = 1e6;

double _snapped(double value) => (value * _snap).round() / _snap;

List<double?> roundToTotal(List<double?> values, double? total) {
  final plain = [for (final v in values) v?.roundToDouble()];
  if (total == null) return plain;
  final snapped = [for (final v in values) v == null ? null : _snapped(v)];
  final floors = [for (final v in snapped) v?.floorToDouble()];
  final known = [
    for (var i = 0; i < floors.length; i++)
      if (floors[i] != null) i,
  ];
  final floorSum = known.fold<int>(0, (sum, i) => sum + floors[i]!.toInt());
  final missing = total.round() - floorSum;
  if (missing < 0 || missing > known.length) return plain;
  double fraction(int i) => _snapped(snapped[i]! - floors[i]!);
  final order = [...known]..sort((a, b) {
    final byFraction = fraction(b).compareTo(fraction(a));
    return byFraction != 0 ? byFraction : a.compareTo(b);
  });
  final bumped = order.take(missing).toSet();
  return [
    for (var i = 0; i < floors.length; i++)
      floors[i] == null ? null : floors[i]! + (bumped.contains(i) ? 1 : 0),
  ];
}

List<MacroBreakdown> roundMacroRows(
  List<MacroBreakdown> rows,
  MacroBreakdown total,
) {
  final calories = roundToTotal([
    for (final r in rows) r.calories,
  ], total.calories);
  final protein = roundToTotal([
    for (final r in rows) r.protein,
  ], total.protein);
  final carbs = roundToTotal([for (final r in rows) r.carbs], total.carbs);
  final fat = roundToTotal([for (final r in rows) r.fat], total.fat);
  return [
    for (var i = 0; i < rows.length; i++)
      MacroBreakdown(
        calories: calories[i]!,
        protein: protein[i]!,
        carbs: carbs[i]!,
        fat: fat[i]!,
      ),
  ];
}

List<MealNutrition> roundNutritionRows(
  List<MealNutrition> rows,
  MealNutrition total,
) {
  final calories = roundToTotal([
    for (final r in rows) r.caloriesKcal,
  ], total.caloriesKcal);
  final protein = roundToTotal([
    for (final r in rows) r.proteinG,
  ], total.proteinG);
  final carbs = roundToTotal([
    for (final r in rows) r.carbohydrateG,
  ], total.carbohydrateG);
  final fat = roundToTotal([for (final r in rows) r.fatG], total.fatG);
  return [
    for (var i = 0; i < rows.length; i++)
      MealNutrition(
        caloriesKcal: calories[i],
        proteinG: protein[i],
        carbohydrateG: carbs[i],
        fatG: fat[i],
      ),
  ];
}

int sumRounded(Iterable<double?> values) =>
    values.fold(0, (sum, v) => sum + (v?.round() ?? 0));
