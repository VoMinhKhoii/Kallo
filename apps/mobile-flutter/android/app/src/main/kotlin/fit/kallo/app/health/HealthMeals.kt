package fit.kallo.app.health

import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import java.time.ZoneId

internal fun mealRecord(meal: Map<String, Any>): NutritionRecord {
  val at = meal.instant("at")
  val end = at.plusMillis(1)
  val zone = ZoneId.systemDefault().rules
  val nutrients = meal.getValue("nutrients") as Map<*, *>

  fun amount(key: String) = (nutrients[key] as? Number)?.toDouble()
  fun grams(key: String) = amount(key)?.let { Mass.grams(it) }
  fun milligrams(key: String) = amount(key)?.let { Mass.milligrams(it) }
  fun micrograms(key: String) = amount(key)?.let { Mass.micrograms(it) }

  return NutritionRecord(
    startTime = at,
    startZoneOffset = zone.getOffset(at),
    endTime = end,
    endZoneOffset = zone.getOffset(end),
    metadata = meal.metadata(),
    name = meal.getValue("name") as String,
    energy = amount("caloriesKcal")?.let { Energy.kilocalories(it) },
    protein = grams("proteinG"),
    totalCarbohydrate = grams("carbohydrateG"),
    totalFat = grams("fatG"),
    dietaryFiber = grams("fiberG"),
    sodium = milligrams("sodiumMg"),
    calcium = milligrams("calciumMg"),
    iron = milligrams("ironMg"),
    magnesium = milligrams("magnesiumMg"),
    phosphorus = milligrams("phosphorusMg"),
    potassium = milligrams("potassiumMg"),
    zinc = milligrams("zincMg"),
    manganese = milligrams("manganeseMg"),
    vitaminE = milligrams("vitaminEMg"),
    vitaminC = milligrams("vitaminCMg"),
    thiamin = milligrams("vitaminB1Mg"),
    riboflavin = milligrams("vitaminB2Mg"),
    niacin = milligrams("vitaminPpMg"),
    pantothenicAcid = milligrams("vitaminB5Mg"),
    vitaminB6 = milligrams("vitaminB6Mg"),
    copper = micrograms("copperMcg"),
    vitaminA = micrograms("vitaminAMcg"),
    vitaminD = micrograms("vitaminDMcg"),
    vitaminK = micrograms("vitaminKMcg"),
    folate = micrograms("vitaminB9Mcg"),
    vitaminB12 = micrograms("vitaminB12Mcg"),
    biotin = micrograms("vitaminHMcg"),
  )
}
