enum HealthKind { meals, weight, steps }

enum HealthAvailability { available, needsInstall, unavailable }

enum HealthGrant {
  granted,
  denied,
  notAsked,
  unknown;

  bool get mayUse => this == granted || this == unknown;
}

class HealthAccess {
  const HealthAccess({
    required this.meals,
    required this.weightOut,
    required this.weightIn,
    required this.steps,
  });

  factory HealthAccess.fromMap(Map<Object?, Object?> map) => HealthAccess(
    meals: _grant(map['meals']),
    weightOut: _grant(map['weightOut']),
    weightIn: _grant(map['weightIn']),
    steps: _grant(map['steps']),
  );

  final HealthGrant meals;
  final HealthGrant weightOut;
  final HealthGrant weightIn;
  final HealthGrant steps;

  bool allows(HealthKind kind) => switch (kind) {
    HealthKind.meals => meals.mayUse,
    HealthKind.weight => weightOut.mayUse || weightIn.mayUse,
    HealthKind.steps => steps.mayUse,
  };

  static HealthGrant _grant(Object? name) =>
      HealthGrant.values.asNameMap()[name] ?? HealthGrant.denied;
}

typedef HealthMeal =
    ({
      String id,
      int version,
      String name,
      DateTime at,
      Map<String, double> nutrients,
    });

typedef HealthWeight = ({String id, int version, DateTime at, double kg});

typedef WeightReading = ({String id, DateTime at, double kg});

typedef WeightChanges =
    ({String cursor, List<WeightReading> readings, List<String> deleted});

typedef DaySteps = ({String date, int steps});
