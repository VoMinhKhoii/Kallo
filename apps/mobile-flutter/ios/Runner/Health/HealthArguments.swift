import Foundation

struct HealthArguments {
  let values: [String: Any]

  func get<Value>(_ key: String) throws -> Value {
    guard let value = values[key] as? Value else { throw HealthFailure.failed }
    return value
  }

  func optional<Value>(_ key: String) throws -> Value? {
    guard let value = values[key], !(value is NSNull) else { return nil }
    return try get(key)
  }

  func date(_ key: String) throws -> Date {
    let milliseconds: Int64 = try get(key)
    return Date(timeIntervalSince1970: Double(milliseconds) / 1000)
  }

  func range() throws -> Range<Date> {
    let from = try date("from")
    let to = try date("to")
    guard from <= to else { throw HealthFailure.failed }
    return from..<to
  }

  func entries(_ key: String) throws -> [HealthArguments] {
    let entries: [[String: Any]] = try get(key)
    return entries.map(HealthArguments.init(values:))
  }
}
