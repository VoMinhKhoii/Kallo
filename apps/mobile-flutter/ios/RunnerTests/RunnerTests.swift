import HealthKit
import XCTest

@testable import Runner

final class RunnerTests: XCTestCase {
  func testNutrientUnits() throws {
    let calories = try XCTUnwrap(Nutrients.byKey["caloriesKcal"])
    let protein = try XCTUnwrap(Nutrients.byKey["proteinG"])
    let sodium = try XCTUnwrap(Nutrients.byKey["sodiumMg"])
    let folate = try XCTUnwrap(Nutrients.byKey["vitaminB9Mcg"])

    XCTAssertEqual(calories.type.identifier, HKQuantityTypeIdentifier.dietaryEnergyConsumed.rawValue)
    XCTAssertEqual(calories.unit, .kilocalorie())
    XCTAssertEqual(protein.type.identifier, HKQuantityTypeIdentifier.dietaryProtein.rawValue)
    XCTAssertEqual(protein.unit, .gram())
    XCTAssertEqual(sodium.type.identifier, HKQuantityTypeIdentifier.dietarySodium.rawValue)
    XCTAssertEqual(sodium.unit, .gramUnit(with: .milli))
    XCTAssertEqual(folate.type.identifier, HKQuantityTypeIdentifier.dietaryFolate.rawValue)
    XCTAssertEqual(folate.unit, .gramUnit(with: .micro))
    XCTAssertNil(Nutrients.byKey["betaCaroteneMcg"])
  }

  func testLockedStoreError() {
    let error = NSError(domain: HKErrorDomain, code: HKError.errorDatabaseInaccessible.rawValue)
    XCTAssertEqual(HealthFailure.code(for: error), "locked")
  }
}
