import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/day_span.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/progress_day.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/progress_history.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/square_grid.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/weight_load.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/weight_trend.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/weight/weight_card.dart';
import 'package:kallo_mobile/models/profile/heatmap.dart';
import 'package:kallo_mobile/models/profile/weight.dart';
import 'package:kallo_mobile/models/trend.dart';

import 'progress_fixtures.dart';

DateTime _day(int month, int day, [int year = 2026]) =>
    DateTime.utc(year, month, day);

HeatmapCell _cell(
  HeatmapCellStatus status, {
  double? ratio,
  String date = '2026-12-10',
}) => HeatmapCell(
  date: date,
  ratio: ratio,
  consumedRatio: ratio,
  calories: 900,
  status: status,
);

ProgressHistory _history({
  WeightSummaryData? older,
  List<({String date, double kg})> weights = const [],
  Set<String> skipped = const {},
}) => ProgressHistory(
  todayDate: progressToday,
  heatmap: heatmapOf(tidyWeeks),
  recentWeights: weightsOf(weights, recent: true),
  olderWeights: older,
  skipped: skipped,
);

void main() {
  group('pages', () {
    List<DaySpan> spans(
      ProgressView view,
      DateTime today,
      DateTime? first, {
      int covered = kProgressDays,
    }) => progressSpans(
      view,
      today: today,
      firstRecord: first,
      covered: shiftDay(today, 1 - covered),
    );
    List<int> months(
      DateTime today,
      DateTime? first, {
      int covered = kProgressDays,
    }) => [
      for (final span in spans(
        ProgressView.month,
        today,
        first,
        covered: covered,
      ))
        span.first.month,
    ];

    test('reach only months the loaded days cover whole', () {
      expect(months(_day(12, 23), _day(9, 25)), [12, 11, 10]);
      expect(months(_day(12, 30), _day(1, 1)), [12, 11]);
      expect(months(_day(3, 31), _day(1, 1)), [3, 2, 1]);
    });

    test('stop at the first record, through an empty month between', () {
      expect(months(_day(12, 23), null, covered: kArchiveDays), [12]);
      expect(months(_day(12, 23), _day(12, 5), covered: kArchiveDays), [12]);
      expect(months(_day(12, 23), _day(7, 31), covered: kArchiveDays), [
        12,
        11,
        10,
        9,
        8,
        7,
      ]);
    });

    test('stop at 12 months, whatever day it is', () {
      for (var i = 0; i < 366; i++) {
        final today = shiftDay(_day(1, 1), i);
        final all = spans(
          ProgressView.month,
          today,
          _day(1, 1, 2020),
          covered: kArchiveDays,
        );
        expect(all, hasLength(12), reason: '$today');
        expect(all.last.first.isBefore(shiftDay(today, -370)), isFalse);
      }
    });

    test('turn 90 days at a time with no day lost between', () {
      final all = spans(
        ProgressView.ninetyDays,
        _day(12, 23),
        _day(1, 1, 2020),
        covered: kArchiveDays,
      );
      expect(all, hasLength(4));
      for (var i = 1; i < all.length; i++) {
        expect(all[i].length, 90);
        expect(shiftDay(all[i].last, 1), all[i - 1].first);
      }
      expect(all.last.first, _day(12, 29, 2025));
    });
  });

  group('history past 90 days', () {
    ProgressHistory build({
      required List<String> weeks,
      ProgressArchive? archive,
      List<({String date, double kg})> weights = const [],
    }) => ProgressHistory(
      todayDate: progressToday,
      heatmap: heatmapOf(weeks),
      recentWeights: weightsOf(weights, recent: true),
      olderWeights: weightsOf(weights, recent: false),
      archive: archive,
    );
    final lately = [
      '    ---',
      for (var i = 0; i < 10; i++) '-------',
      'ooooooo',
      'ooooooo',
      'oot....',
    ];
    List<int> monthsOf(ProgressHistory history) => [
      for (final span in history.spans(ProgressView.month)) span.first.month,
    ];

    test('offers one page more only where the records run to the edge', () {
      final running = build(weeks: tidyWeeks);
      expect(monthsOf(running), [12, 11, 10, 9]);
      expect(
        running.pendingSpan(ProgressView.month),
        DaySpan.monthOf(_day(9, 1)),
      );
      expect(running.spans(ProgressView.ninetyDays), hasLength(2));

      final recent = build(weeks: lately);
      expect(monthsOf(recent), [12]);
      expect(recent.spans(ProgressView.ninetyDays), hasLength(1));
    });

    test('goes back to the first record once it is loaded', () {
      final history = build(
        weeks: tidyWeeks,
        archive: archiveFrom('2026-06-20'),
      );
      expect(monthsOf(history), [12, 11, 10, 9, 8, 7, 6]);
      expect(history.pendingSpan(ProgressView.month), isNull);
    });

    test('finds the months of someone back after a long break', () {
      final away = build(weeks: lately, archive: archiveFrom('2026-05-02'));
      expect(monthsOf(away).last, 5);
    });

    test('keeps the newest answer for the days both hold', () {
      final history = build(
        weeks: tidyWeeks,
        archive: archiveFrom('2026-01-01'),
      );
      expect(history[_day(12, 6)]!.mark, DayMark.over);
      expect(history[_day(8, 6)]!.mark, DayMark.onTarget);
    });

    test('each page asks about its own days, however old', () {
      final history = build(
        weeks: tidyWeeks,
        archive: archiveFrom('2026-01-01'),
      );
      List<DateTime> asked(DaySpan span) => [
        for (final day in history.waitingIn(span)) day.date,
      ];
      expect(asked(DaySpan.monthOf(_day(12, 1))), [_day(12, 13)]);
      expect(asked(DaySpan.monthOf(_day(10, 1))), isEmpty);
      expect(asked(DaySpan.monthOf(_day(8, 1))), contains(_day(8, 5)));
      expect(asked(DaySpan(_day(9, 25), _day(12, 23))), [
        _day(12, 13),
        _day(11, 22),
      ]);
    });

    test('says no change for a month whose start may be missing', () {
      const weights = [
        (date: '2026-10-05', kg: 79.4),
        (date: '2026-10-26', kg: 78.2),
        (date: '2026-12-20', kg: 77.0),
      ];
      WeightLoad load(ProgressHistory history, int month) => weightLoadFor(
        history,
        ProgressView.month,
        DaySpan.monthOf(_day(month, 1)),
        olderFailed: false,
      );
      final pending = build(weeks: tidyWeeks, weights: weights);
      expect(load(pending, 10), WeightLoad.settling);
      expect(load(pending, 12), WeightLoad.ready);
      final loaded = build(
        weeks: tidyWeeks,
        weights: weights,
        archive: archiveFrom('2026-01-01'),
      );
      expect(load(loaded, 10), WeightLoad.ready);
    });

    test('keeps a change the same once older weigh-ins arrive', () {
      const weights = [
        (date: '2026-12-05', kg: 75.0),
        (date: '2026-12-20', kg: 76.0),
      ];
      final december = DaySpan.monthOf(_day(12, 1));
      for (final archive in [null, archiveFrom('2026-01-01', startKg: 90)]) {
        final history = build(
          weeks: tidyWeeks,
          weights: weights,
          archive:
              archive == null
                  ? null
                  : (
                    heatmap: archive.heatmap,
                    weights: weightsOf(const [
                      (date: '2026-09-20', kg: 80.0),
                      (date: '2026-12-05', kg: 75.0),
                      (date: '2026-12-20', kg: 76.0),
                    ], recent: false),
                  ),
        );
        expect(
          history.knowsStartOf(ProgressView.month, december),
          isTrue,
          reason: '$archive',
        );
        final page = history.weightPage(ProgressView.month, december);
        expect(page.change!.kg, 1);
        expect(page.change!.direction, TrendDirection.up);
      }
    });

    test('says no change for the last month the year reaches', () {
      const weights = [
        (date: '2026-01-05', kg: 75.0),
        (date: '2026-01-25', kg: 76.0),
      ];
      final history = build(
        weeks: tidyWeeks,
        archive: (
          heatmap: archiveFrom('2025-01-01').heatmap,
          weights: weightsOf(weights, recent: false),
        ),
      );
      WeightLoad load(int month) => weightLoadFor(
        history,
        ProgressView.month,
        DaySpan.monthOf(_day(month, 1)),
        olderFailed: false,
      );
      expect(load(1), WeightLoad.settling);
      expect(load(2), WeightLoad.ready);
    });

    test('never offers an empty month Home did load', () {
      ProgressHistory startedOn(String first, String today) => ProgressHistory(
        todayDate: today,
        heatmap: HeatmapData(
          cells: [
            [_cell(HeatmapCellStatus.logged, ratio: 1, date: first)],
          ],
          monthHeaders: const [],
        ),
        recentWeights: null,
        olderWeights: null,
      );
      final history = startedOn('2026-03-02', '2026-05-01');
      expect(monthsOf(history), [5, 4, 3]);
      expect(history.pendingSpan(ProgressView.month), isNull);
    });

    test('offers the next page to retry from when the older days failed', () {
      final failed = ProgressHistory(
        todayDate: progressToday,
        heatmap: heatmapOf(lately),
        recentWeights: null,
        olderWeights: null,
        archiveFailed: true,
      );
      expect(monthsOf(failed), [12, 11]);
      expect(failed.spans(ProgressView.ninetyDays), hasLength(2));
    });

    test('measures 90 days inside the 90 days, loaded or not', () {
      final span = DaySpan(_day(9, 25), _day(12, 23));
      WeightPage page(ProgressArchive? archive) => build(
        weeks: tidyWeeks,
        weights: noisyWeights,
        archive: archive,
      ).weightPage(ProgressView.ninetyDays, span);
      expect(page(null).before, isNull);
      expect(page(archiveFrom('2026-01-01')).before, isNull);
    });
  });

  test('a day reads as the person sees it', () {
    DayMark? of(HeatmapCellStatus status, {double? ratio}) =>
        markOf(_cell(status, ratio: ratio));
    const logged = HeatmapCellStatus.logged;
    expect(of(logged, ratio: 0.849), DayMark.under);
    expect(of(logged, ratio: 0.85), DayMark.onTarget);
    expect(of(logged, ratio: 1.15), DayMark.onTarget);
    expect(of(logged, ratio: 1.151), DayMark.over);
    expect(of(HeatmapCellStatus.partial), DayMark.under);
    expect(of(HeatmapCellStatus.unlogged), isNull);
    expect(of(logged), isNull);
  });

  test('a server that still sends the cheat flag changes nothing', () {
    final json =
        _cell(HeatmapCellStatus.logged, ratio: 1).toJson()
          ..['hasCheatMeal'] = true;
    expect(markOf(HeatmapCell.fromJson(json)), DayMark.onTarget);
  });

  test('today is neither counted nor waiting', () {
    final today = ProgressDay(
      _cell(HeatmapCellStatus.partial, date: progressToday),
      today: utcDay(progressToday),
    );
    expect(today.mark, isNull);
    expect(today.waiting, isFalse);
    final skipped = ProgressDay(
      _cell(
        HeatmapCellStatus.partial,
        date: progressToday,
      ).copyWith(skipped: true),
      today: utcDay(progressToday),
    );
    expect(skipped.skipped, isFalse);
    expect(today.readable, isTrue);
  });

  test('a skipped day stops waiting and stays Under', () {
    final before = _history();
    final after = _history(skipped: {'2026-12-13', '2026-12-12'});
    final skipped = after[_day(12, 13)]!;
    expect(skipped.skipped, isTrue);
    expect(skipped.waiting, isFalse);
    expect(skipped.unconfirmed, isTrue);
    expect(skipped.mark, DayMark.under);

    expect(after[_day(12, 12)]!.skipped, isFalse);
    expect(after[_day(12, 12)]!.mark, DayMark.under);

    final december = DaySpan.monthOf(_day(12, 1));
    expect(after.waitingIn(december), isEmpty);
    for (final mark in DayMark.values) {
      expect(after.count(december, mark), before.count(december, mark));
    }
  });

  test('a skip the server knows survives being saved and read back', () {
    final json =
        _cell(HeatmapCellStatus.partial).copyWith(skipped: true).toJson();
    final cell = HeatmapCell.fromJson(json);
    expect(ProgressDay(cell, today: utcDay(progressToday)).skipped, isTrue);

    final open = HeatmapCell.fromJson(json..remove('skipped'));
    expect(open.skipped, isFalse);
    expect(ProgressDay(open, today: utcDay(progressToday)).waiting, isTrue);
  });

  test('waiting days come newest first and count as Under', () {
    final history = _history();
    expect(
      [
        for (final day in history.waitingIn(DaySpan(_day(9, 25), _day(12, 23))))
          day.date,
      ],
      [_day(12, 13), _day(11, 22)],
    );
    final december = DaySpan.monthOf(_day(12, 1));
    expect(history.count(december, DayMark.under), 2);
    expect(history.count(december, DayMark.onTarget), 19);
  });

  group('weight change', () {
    WeightChange change(double kg, WeightGoalDirection goal) =>
        WeightChange(kg, goal);

    test('is good toward the goal and bad away from it', () {
      expect(change(-1.1, WeightGoalDirection.down).tone, TrendTone.good);
      expect(change(1.1, WeightGoalDirection.down).tone, TrendTone.bad);
      expect(change(1.1, WeightGoalDirection.up).tone, TrendTone.good);
      expect(change(-1.1, WeightGoalDirection.up).tone, TrendTone.bad);
    });

    test('is flat and grey under a quarter kilo', () {
      final small = change(-0.2, WeightGoalDirection.down);
      expect(small.direction, TrendDirection.flat);
      expect(small.tone, TrendTone.neutral);
      expect(
        change(-0.3, WeightGoalDirection.down).direction,
        TrendDirection.down,
      );
    });

    test('is good within half a kilo when maintaining', () {
      expect(change(0.5, WeightGoalDirection.flat).tone, TrendTone.good);
      expect(change(-0.6, WeightGoalDirection.flat).tone, TrendTone.bad);
    });

    test('starts from the last weigh-in before the page', () {
      final page = WeightPage(
        weighIns: [
          (date: _day(11, 20), kg: 71),
          (date: _day(11, 28), kg: 70),
          (date: _day(12, 3), kg: 69.5),
          (date: _day(12, 9), kg: 69),
        ],
        span: DaySpan.monthOf(_day(12, 1)),
        goal: WeightGoalDirection.down,
        lineFrom: _day(10, 31),
      );
      expect(page.before!.kg, 70);
      expect(page.change!.kg, 1);
    });

    test('says nothing about one weigh-in or none', () {
      final lone = [(date: _day(12, 3), kg: 69.5)];
      WeightPage page(int month) => WeightPage(
        weighIns: lone,
        span: DaySpan.monthOf(_day(month, 1)),
        goal: WeightGoalDirection.down,
        lineFrom: _day(month, 1),
      );
      expect(page(12).change, isNull);
      expect(page(11).change, isNull);
    });
  });

  test('an older reading stays on the line, not in the figure', () {
    final history = ProgressHistory(
      todayDate: progressToday,
      heatmap: heatmapOf(tidyWeeks),
      recentWeights: weightsOf(const [
        (date: '2026-12-10', kg: 75),
        (date: '2026-12-20', kg: 74),
      ], recent: true).copyWith(currentWeight: 70),
      olderWeights: weightsOf(const [
        (date: '2026-11-10', kg: 76),
      ], recent: false),
    );
    final latest = history.weightPage(
      ProgressView.month,
      DaySpan.monthOf(_day(12, 1)),
    );
    expect(latest.points.last.kg, 74);
    expect(latest.change, isNull);
    expect(WeightCard.figureOf(latest, null, isLatest: true), '70.0');
    expect(WeightCard.figureOf(latest, _day(12, 20), isLatest: true), '74.0');

    final before = history.weightPage(
      ProgressView.month,
      DaySpan.monthOf(_day(11, 1)),
    );
    expect(WeightCard.figureOf(before, null, isLatest: false), '76.0');
  });

  test('today\'s weights win over an older copy of the same days', () {
    final history = _history(
      weights: const [(date: '2026-12-20', kg: 68)],
      older: weightsOf(const [
        (date: '2026-10-02', kg: 72),
        (date: '2026-12-20', kg: 75),
      ], recent: false),
    );
    expect([for (final w in history.weighIns) w.kg], [72, 68]);
  });

  test('a month needs older weights only when none came before it', () {
    final december = DaySpan.monthOf(_day(12, 1));
    expect(
      _history(
        weights: const [(date: '2026-12-20', kg: 68)],
      ).knowsStartOf(ProgressView.month, december),
      isFalse,
    );
    expect(
      _history(
        weights: const [(date: '2026-11-28', kg: 68)],
      ).knowsStartOf(ProgressView.month, december),
      isTrue,
    );
  });

  test('30 days of weights cover a month up to its 30th day', () {
    bool covered(String today) => ProgressHistory(
      todayDate: today,
      heatmap: null,
      recentWeights: null,
      olderWeights: null,
    ).recentCovers(DaySpan.monthOf(utcDay(today)));
    expect(covered('2026-12-01'), isTrue);
    expect(covered('2026-12-30'), isTrue);
    expect(covered('2026-12-31'), isFalse);
  });

  test('only the month in progress is drawn with its first day missing', () {
    WeightLoad load(
      String today,
      DaySpan span, {
      String weighedOn = '2026-12-20',
      ProgressView view = ProgressView.month,
    }) => weightLoadFor(
      ProgressHistory(
        todayDate: today,
        heatmap: null,
        recentWeights: weightsOf([(date: weighedOn, kg: 68)], recent: true),
        olderWeights: null,
      ),
      view,
      span,
      olderFailed: true,
    );
    final december = DaySpan.monthOf(_day(12, 1));
    expect(load('2026-12-30', december), WeightLoad.settling);
    expect(load('2026-12-31', december), WeightLoad.settling);
    expect(
      load('2026-05-01', DaySpan.monthOf(_day(4, 1)), weighedOn: '2026-04-15'),
      WeightLoad.failed,
    );
    expect(
      load(
        '2026-12-31',
        DaySpan(_day(10, 3), _day(12, 31)),
        view: ProgressView.ninetyDays,
      ),
      WeightLoad.failed,
    );
  });

  test('the kilo axis holds every value on whole steps', () {
    for (final values in [
      [68.1, 70.3],
      [69.0],
      [60.2, 90.4],
      [68.0, 71.0],
    ]) {
      final axis = kgAxisFor(values, fallback: 70);
      final high = axis.low + axis.rows * axis.step;
      expect(axis.low, lessThanOrEqualTo(values.first));
      expect(high, greaterThanOrEqualTo(values.last));
      expect(axis.low % axis.step, 0);
    }
    expect(kgAxisFor(const [], fallback: 70).low, 69);
  });

  group('the 90 squares', () {
    for (final weekStart in [0, 1, 6]) {
      for (var shift = 0; shift < 7; shift++) {
        test('fill to the right edge, week from $weekStart, +$shift', () {
          final today = shiftDay(_day(12, 20), shift);
          final grid = SquareGrid(
            width: 346,
            gutter: 27,
            span: DaySpan(shiftDay(today, -89), today),
            weekStart: weekStart,
          );
          expect(grid.side, 20);
          expect(grid.rectOf(today).right, closeTo(346, 0.001));
          expect(grid.rectOf(grid.span.first).left, greaterThanOrEqualTo(27));
          for (final day in grid.span.days) {
            expect(grid.dayAt(grid.rectOf(day).center), day);
          }
        });
      }
    }

    test('keep one height however wide the labels beside them are', () {
      double height(double gutter) =>
          SquareGrid(
            width: 346,
            gutter: gutter,
            span: DaySpan(_day(9, 25), _day(12, 23)),
            weekStart: 0,
          ).height;
      expect(height(27), 158);
      expect(height(44), 158);
    });

    test('answer nothing outside their days', () {
      final grid = SquareGrid(
        width: 346,
        gutter: 27,
        span: DaySpan(_day(9, 25), _day(12, 23)),
        weekStart: 0,
      );
      expect(grid.dayAt(const Offset(30, 5)), isNull);
      expect(grid.dayAt(const Offset(10, 60)), isNull);
      expect(grid.dayAt(const Offset(340, 150)), isNull);
    });
  });
}
