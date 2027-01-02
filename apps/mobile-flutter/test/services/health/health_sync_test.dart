import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/health/health_settings_store.dart';
import 'package:kallo_mobile/services/health/health_sync.dart';
import 'package:kallo_mobile/services/health/health_channel.dart';
import 'package:kallo_mobile/services/health/health_models.dart';

import 'health_test_support.dart';

const _user = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
const _meal = 'kallo:a0eebc99:meal:';
const _weight = 'kallo:a0eebc99:weight:';

HealthMeal _saved(
  String id,
  int version, [
  Map<String, double> nutrients = const {'caloriesKcal': 500},
]) => (
  id: id,
  version: version,
  name: 'bún chả',
  at: DateTime(2027, 1, 2, 8),
  nutrients: nutrients,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late Directory folder;
  late FakePhone phone;
  late FakeServer server;
  late HealthSettingsStore store;
  late DateTime now;
  late String? signedIn;
  late List<String> refreshed;
  late HealthSync sync;

  setUp(() async {
    folder = await Directory.systemTemp.createTemp('health');
    phone = FakePhone();
    server = FakeServer();
    store = HealthSettingsStore(directory: () async => folder);
    now = DateTime(2027, 1, 2, 9, 30);
    signedIn = _user;
    refreshed = [];
    phone.plugIn();
    sync = HealthSync(
      channel: const HealthChannel(),
      api: server,
      store: store,
      signedInUserId: () => signedIn,
      now: () => now,
    )..onWeightsImported = refreshed.add;
  });

  tearDown(() => folder.delete(recursive: true));

  Future<void> turnOn(HealthKind kind) async {
    await sync.turnOn(_user, kind);
    await sync.idle;
  }

  test('does nothing until the person turns something on', () async {
    await sync.catchUp(_user);
    expect(phone.calls, isEmpty);
    expect(server.windows, isEmpty);
  });

  group('meals', () {
    test('writes new and edited meals, removes deleted ones', () async {
      phone.meals.addAll({
        '${_meal}same': 5,
        '${_meal}edited': 5,
        '${_meal}deleted': 5,
      });
      server.saved = [_saved('same', 5), _saved('edited', 6), _saved('new', 1)];
      await turnOn(HealthKind.meals);

      expect(phone.meals, {
        '${_meal}same': 5,
        '${_meal}edited': 6,
        '${_meal}new': 1,
      });
      final save = phone.calls.singleWhere((c) => c.method == 'saveMeals');
      expect((save.arguments as Map)['meals'] as List, hasLength(2));
    });

    test('leaves the entries of another account alone', () async {
      phone.meals['kallo:ffffffff:meal:theirs'] = 1;
      await turnOn(HealthKind.meals);
      expect(phone.meals, contains('kallo:ffffffff:meal:theirs'));
    });

    test('covers a month at first, a week later on, then one day', () async {
      await turnOn(HealthKind.meals);
      await sync.catchUp(_user);
      await sync.afterWrite(_user, HealthKind.meals, '2026-11-30');
      expect(server.windows, [
        (DateTime(2026, 12, 4), DateTime(2027, 1, 3)),
        (DateTime(2026, 12, 27), DateTime(2027, 1, 3)),
        (DateTime(2026, 11, 30), DateTime(2026, 12)),
      ]);
    });

    test('sends the first month later when turning on failed', () async {
      server.duringMeals = () => throw const SocketException('offline');
      await turnOn(HealthKind.meals);
      server.duringMeals = null;
      for (var visit = 0; visit < 2; visit++) {
        now = now.add(kHealthCatchUpInterval);
        await sync.catchUp(_user);
      }
      expect(server.windows.map((window) => window.$1), [
        DateTime(2026, 12, 4),
        DateTime(2026, 12, 4),
        DateTime(2026, 12, 27),
      ]);
    });

    test('skips a meal that has no numbers', () async {
      server.saved = [_saved('legacy', 1, const {})];
      await turnOn(HealthKind.meals);
      expect(phone.methods, isNot(contains('saveMeals')));
    });

    test('writes nothing when the account changed on the way', () async {
      server.saved = [_saved('mine', 1)];
      server.duringMeals = () => signedIn = 'someone-else';
      await turnOn(HealthKind.meals);
      expect(phone.meals, isEmpty);
    });

    test('touches nothing without access', () async {
      phone.access['meals'] = 'denied';
      await turnOn(HealthKind.meals);
      expect(server.windows, isEmpty);
    });

    test('checks again only after a pause', () async {
      await store.update(
        _user,
        (s) => s.withKind(HealthKind.meals, enabled: true),
      );
      await sync.catchUp(_user);
      now = now.add(const Duration(minutes: 1));
      await sync.catchUp(_user);
      expect(server.windows, hasLength(1));
      now = now.add(kHealthCatchUpInterval);
      await sync.catchUp(_user);
      expect(server.windows, hasLength(2));
    });
  });

  group('weight', () {
    Map<String, Object> reading(DateTime at, double kg, [String id = 'r']) => {
      'id': id,
      'at': at.millisecondsSinceEpoch,
      'kg': kg,
    };

    test('brings in the last reading of each day', () async {
      phone.readings = [
        reading(DateTime(2027, 1, 1, 21), 71.239, 'late'),
        reading(DateTime(2027, 1, 1, 7), 70.4, 'early'),
        reading(DateTime(2026, 12, 31, 7), 70.9, 'before'),
      ];
      await turnOn(HealthKind.weight);
      expect(server.imported, {
        '2027-01-01': (id: 'late', at: DateTime(2027, 1, 1, 21), kg: 71.239),
        '2026-12-31': (id: 'before', at: DateTime(2026, 12, 31, 7), kg: 70.9),
      });
      expect(refreshed, [_user]);
    });

    test('drops impossible, future and very old readings', () async {
      phone.readings = [
        reading(DateTime(2025, 12, 31, 7), 70),
        reading(DateTime(2027, 1, 1, 7), 12),
        reading(DateTime(2027, 1, 1, 8), 420),
        reading(DateTime(2027, 1, 3, 7), 70),
      ];
      await turnOn(HealthKind.weight);
      expect(server.imported, isEmpty);
    });

    test('keeps a reading from a scale whose clock runs ahead', () async {
      phone.readings = [reading(DateTime(2027, 1, 2, 9, 32), 70)];
      await turnOn(HealthKind.weight);
      expect(server.imported.keys, ['2027-01-02']);
    });

    test(
      'continues from the last cursor, and keeps it if saving fails',
      () async {
        phone.readings = [reading(DateTime(2027, 1, 1, 7), 70)];
        server.importError = const SocketException('offline');
        await turnOn(HealthKind.weight);
        expect((await store.load(_user)).weightCursor, isNull);

        server.importError = null;
        await sync.afterWrite(_user, HealthKind.weight, '2027-01-02');
        expect((await store.load(_user)).weightCursor, 'next');
        await sync.afterWrite(_user, HealthKind.weight, '2027-01-02');
        expect(phone.cursorSeen, 'next');
      },
    );

    test('starts over until a first reading arrives', () async {
      await turnOn(HealthKind.weight);
      expect((await store.load(_user)).weightCursor, isNull);

      phone.readings = [reading(DateTime(2026, 6, 1, 7), 74)];
      await sync.afterWrite(_user, HealthKind.weight, '2027-01-02');
      expect(server.imported, hasLength(1));
      expect((await store.load(_user)).weightCursor, 'next');
    });

    test('drops readings deleted on the phone, in batches', () async {
      await store.update(_user, (s) => s.withCursor('before'));
      phone.deleted = [for (var i = 0; i < 401; i++) 'gone-$i'];
      await turnOn(HealthKind.weight);
      expect(server.removed.map((ids) => ids.length), [400, 1]);
      expect(server.imported, isEmpty);
      expect(refreshed, [_user]);
    });

    test('goes back to the reading before a deleted one', () async {
      await store.update(_user, (s) => s.withCursor('before'));
      phone
        ..deleted = ['wrong']
        ..stillThere = [reading(DateTime(2027, 1, 2, 7), 70)];
      await turnOn(HealthKind.weight);
      expect(server.removed, [
        ['wrong'],
      ]);
      expect(server.imported.keys, ['2027-01-02']);
      expect(server.imported.values.single.kg, 70);
      expect((await store.load(_user)).weightCursor, 'after-before');
    });

    test('shows a removal even when the import after it fails', () async {
      await store.update(_user, (s) => s.withCursor('before'));
      phone
        ..deleted = ['wrong']
        ..stillThere = [reading(DateTime(2027, 1, 2, 7), 70)];
      server.importError = const SocketException('offline');
      await turnOn(HealthKind.weight);
      expect(refreshed, [_user]);
      expect((await store.load(_user)).weightCursor, 'before');
    });

    test('sends nothing more once another account has signed in', () async {
      await store.update(_user, (s) => s.withCursor('before'));
      phone
        ..deleted = ['gone']
        ..readings = [reading(DateTime(2027, 1, 1, 7), 70)];
      server.duringRemoval = () => signedIn = 'someone-else';
      await turnOn(HealthKind.weight);
      expect(server.removed, hasLength(1));
      expect(server.imported, isEmpty);
      expect((await store.load(_user)).weightCursor, 'before');
    });

    test(
      'keeps a weight whose day is outside the window asked about',
      () async {
        phone.weights['${_weight}2026-12-26'] = 70;
        await store.update(
          _user,
          (s) => s
              .withKind(HealthKind.weight, enabled: true)
              .withFirstWindowSent(HealthKind.weight),
        );
        await sync.catchUp(_user);
        expect(phone.weights, {'${_weight}2026-12-26': 70.0});
      },
    );

    test('leaves the charts alone when nothing changed', () async {
      phone.readings = [reading(DateTime(2027, 1, 1, 7), 70)];
      server.changed = 0;
      await turnOn(HealthKind.weight);
      expect(refreshed, isEmpty);
    });

    test('writes typed weights and removes deleted ones', () async {
      phone.weights.addAll({
        '${_weight}2026-12-30': 70.5,
        '${_weight}2026-12-31': 70,
        '${_weight}2027-01-01': 69,
      });
      server.typed = [
        (date: '2026-12-30', kg: 70.5),
        (date: '2026-12-31', kg: 71),
        (date: '2027-01-02', kg: 72),
      ];
      await turnOn(HealthKind.weight);
      expect(phone.weights, {
        '${_weight}2026-12-30': 70.5,
        '${_weight}2026-12-31': 71.0,
        '${_weight}2027-01-02': 72.0,
      });
      final save = phone.calls.singleWhere((c) => c.method == 'saveWeights');
      final entries = (save.arguments as Map)['weights'] as List;
      expect(entries.map((entry) => (entry as Map)['at']), [
        DateTime(2026, 12, 31, 12).millisecondsSinceEpoch,
        now.millisecondsSinceEpoch,
      ]);
    });

    test(
      'still owes the first month of typed weights until writing is allowed',
      () async {
        phone.access['weightOut'] = 'denied';
        await turnOn(HealthKind.weight);
        expect((await store.load(_user)).owed, {HealthKind.weight});

        phone.access['weightOut'] = 'granted';
        now = now.add(kHealthCatchUpInterval);
        await sync.catchUp(_user);
        expect((await store.load(_user)).owed, isEmpty);
      },
    );

    test('still brings weights in when writing is refused', () async {
      phone.access['weightOut'] = 'denied';
      phone.readings = [reading(DateTime(2027, 1, 1, 7), 70)];
      await turnOn(HealthKind.weight);
      expect(server.imported, hasLength(1));
      expect(phone.methods, isNot(contains('readOwnWeights')));
    });
  });

  test('sends the phone’s daily totals', () async {
    phone.steps = [
      {'date': '2027-01-01', 'steps': 8200},
      {'date': '2027-01-02', 'steps': 640},
    ];
    await turnOn(HealthKind.steps);
    expect(server.steps, [
      (date: '2027-01-01', steps: 8200),
      (date: '2027-01-02', steps: 640),
    ]);
  });

  test('reading the settings during a write never finds them empty', () async {
    await store.update(
      _user,
      (s) => s.withKind(HealthKind.meals, enabled: true),
    );
    var writing = true;
    final writes = Future.wait([
      for (var i = 0; i < 200; i++)
        store.update(_user, (s) => s.withCursor('$i')),
    ]).whenComplete(() => writing = false);
    while (writing) {
      expect((await store.load(_user)).on, {HealthKind.meals});
    }
    await writes;
  });

  test('turning a part off stops a sync that is already running', () async {
    phone.steps = [
      {'date': '2027-01-02', 'steps': 640},
    ];
    for (final kind in [HealthKind.meals, HealthKind.steps]) {
      await store.update(_user, (s) => s.withKind(kind, enabled: true));
    }
    server.saved = [_saved('new', 1)];
    server.duringMeals = () => unawaited(sync.turnOff(_user, HealthKind.steps));
    await sync.catchUp(_user);
    expect(phone.meals, hasLength(1));
    expect(server.steps, isEmpty);
  });

  test('does nothing for a part that is off', () async {
    await turnOn(HealthKind.meals);
    await sync.turnOff(_user, HealthKind.meals);
    server.windows.clear();
    await sync.afterWrite(_user, HealthKind.meals, '2027-01-02');
    expect(server.windows, isEmpty);
  });
}
