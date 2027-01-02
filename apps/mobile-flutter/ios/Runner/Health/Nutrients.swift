import HealthKit

enum Nutrients {
  private static let grams = HKUnit.gram()
  private static let milligrams = HKUnit.gramUnit(with: .milli)
  private static let micrograms = HKUnit.gramUnit(with: .micro)

  static let byKey: [String: (type: HKQuantityType, unit: HKUnit)] = [
    "caloriesKcal": (.dietaryEnergyConsumed, HKUnit.kilocalorie()),
    "proteinG": (.dietaryProtein, grams),
    "carbohydrateG": (.dietaryCarbohydrates, grams),
    "fatG": (.dietaryFatTotal, grams),
    "fiberG": (.dietaryFiber, grams),
    "sodiumMg": (.dietarySodium, milligrams),
    "calciumMg": (.dietaryCalcium, milligrams),
    "ironMg": (.dietaryIron, milligrams),
    "magnesiumMg": (.dietaryMagnesium, milligrams),
    "phosphorusMg": (.dietaryPhosphorus, milligrams),
    "potassiumMg": (.dietaryPotassium, milligrams),
    "zincMg": (.dietaryZinc, milligrams),
    "manganeseMg": (.dietaryManganese, milligrams),
    "vitaminEMg": (.dietaryVitaminE, milligrams),
    "vitaminCMg": (.dietaryVitaminC, milligrams),
    "vitaminB1Mg": (.dietaryThiamin, milligrams),
    "vitaminB2Mg": (.dietaryRiboflavin, milligrams),
    "vitaminPpMg": (.dietaryNiacin, milligrams),
    "vitaminB5Mg": (.dietaryPantothenicAcid, milligrams),
    "vitaminB6Mg": (.dietaryVitaminB6, milligrams),
    "copperMcg": (.dietaryCopper, micrograms),
    "vitaminAMcg": (.dietaryVitaminA, micrograms),
    "vitaminDMcg": (.dietaryVitaminD, micrograms),
    "vitaminKMcg": (.dietaryVitaminK, micrograms),
    "vitaminB9Mcg": (.dietaryFolate, micrograms),
    "vitaminB12Mcg": (.dietaryVitaminB12, micrograms),
    "vitaminHMcg": (.dietaryBiotin, micrograms),
  ].mapValues { (nutrient: (HKQuantityTypeIdentifier, HKUnit)) in
    (HKQuantityType.quantityType(forIdentifier: nutrient.0)!, nutrient.1)
  }

  static let types: Set<HKSampleType> = Set(byKey.values.map(\.type))
}
