import '../../../models/nutrition/nutrition_enums.dart';
import '../../logging/data/logging_models.dart';
import '../logic/today_widget_snapshot.dart' show TodayWidgetMeal;

class TodayWidgetDay {
  const TodayWidgetDay({
    required this.date,
    required this.meals,
    required this.syncedAt,
  });

  final String date;
  final List<TodayWidgetMeal> meals;
  final DateTime syncedAt;
}

class TodayWidgetRecord {
  const TodayWidgetRecord({
    required this.profile,
    required this.day,
    required this.stale,
  });

  factory TodayWidgetRecord.fromJson(Map<String, dynamic> json) =>
      TodayWidgetRecord(
        profile: LoggingProfile(
          userId: json['userId'] as String,
          calorieTarget: json['calorieTarget'] as int,
          proteinTargetG: json['proteinTargetG'] as int,
          carbsTargetG: json['carbsTargetG'] as int,
          fatTargetG: json['fatTargetG'] as int,
          goal: macroGoalFromWire(json['goal'] as String?),
        ),
        stale: json['stale'] as bool,
        day: TodayWidgetDay(
          date: json['date'] as String,
          syncedAt: DateTime.parse(json['syncedAt'] as String),
          meals: [
            for (final meal
                in (json['meals'] as List).cast<Map<String, dynamic>>())
              (
                loggedAt: meal['loggedAt'] as String,
                rawInput: meal['rawInput'] as String,
                kcal: (meal['kcal'] as num?)?.toDouble(),
                protein: (meal['protein'] as num?)?.toDouble(),
                carbs: (meal['carbs'] as num?)?.toDouble(),
                fat: (meal['fat'] as num?)?.toDouble(),
              ),
          ],
        ),
      );

  final LoggingProfile profile;
  final TodayWidgetDay day;
  final bool stale;

  Map<String, Object?> toJson() => {
    'userId': profile.userId,
    'calorieTarget': profile.calorieTarget,
    'proteinTargetG': profile.proteinTargetG,
    'carbsTargetG': profile.carbsTargetG,
    'fatTargetG': profile.fatTargetG,
    'goal': profile.goal?.name,
    'date': day.date,
    'syncedAt': day.syncedAt.toUtc().toIso8601String(),
    'stale': stale,
    'meals': [
      for (final meal in day.meals)
        {
          'loggedAt': meal.loggedAt,
          'rawInput': meal.rawInput,
          'kcal': meal.kcal,
          'protein': meal.protein,
          'carbs': meal.carbs,
          'fat': meal.fat,
        },
    ],
  };
}
