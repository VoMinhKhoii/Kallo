import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/nutrition/logic/overview/nutrition_selection.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';

void main() {
  const opening = NutritionSelection();

  test('opens on seven complete days and lets the server pick the window', () {
    expect(opening.range, NutritionRangeInput.d7);
    expect(opening.request, NutritionRangeInput.auto);
    expect(opening.scope, NutritionDayScope.complete);
    expect(
      opening.withRange(NutritionRangeInput.d30).request,
      NutritionRangeInput.d30,
    );
  });

  test('a new range or new days drop the picked column', () {
    final picked = opening.withColumn(3);
    expect(picked.withRange(NutritionRangeInput.d90).column, isNull);
    expect(picked.withScope(NutritionDayScope.all).column, isNull);
  });

  test('days that fail to load go back, unless they had loaded', () {
    final all = opening.withScope(NutritionDayScope.all);
    expect(all.canGoBack, isTrue);
    expect(all.withColumn(2).failed().scope, NutritionDayScope.complete);
    expect(all.withColumn(2).failed().column, 2);
    expect(all.loaded().canGoBack, isFalse);
    expect(all.loaded().failed().scope, NutritionDayScope.all);
    expect(
      all.withRange(NutritionRangeInput.d30).failed().scope,
      NutritionDayScope.complete,
    );
    expect(
      all.withScope(NutritionDayScope.complete).failed().scope,
      NutritionDayScope.complete,
    );
  });

  test('the page keeps naming the days it still shows', () {
    final all = opening.withScope(NutritionDayScope.all);
    expect(all.shownScope(loaded: false), NutritionDayScope.complete);
    expect(all.shownScope(loaded: true), NutritionDayScope.all);
    expect(opening.shownScope(loaded: false), NutritionDayScope.complete);
  });
}
