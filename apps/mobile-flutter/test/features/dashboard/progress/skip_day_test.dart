import 'dart:async';

import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/logging_day.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/sheet/sheet_capsule_button.dart';

import 'progress_harness.dart';

const _everything = "That's everything I ate";
const _error = 'Couldn’t skip this day';

final _threeMeals = [
  for (var i = 0; i < 3; i++)
    PersistedMeal(
      id: 'm$i',
      rawInput: 'Meal $i',
      loggedAt: '2026-12-13T0$i:00:00Z',
      nutrition: const MealNutrition(
        caloriesKcal: 260,
        proteinG: 10,
        carbohydrateG: 30,
        fatG: 10,
      ),
    ),
];

final _skip = find.widgetWithText(SheetCapsuleButton, 'Skip');

Future<void> _openRow(WidgetTester tester) async {
  await tester.tap(find.text('90 days'));
  await tester.pumpAndSettle();
  await tester.tap(find.text('2 days to confirm'));
  await tester.pumpAndSettle();
}

Future<void> _tapSkip(WidgetTester tester) async {
  await tester.tap(_skip);
  await tester.pumpAndSettle();
}

void main() {
  setUpAll(initializeProgressTests);

  testWidgets('Skip walks to the next day, then closes', (tester) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);

    await _tapSkip(tester);
    expect(find.text('Sunday, November 22'), findsOneWidget);
    await _tapSkip(tester);

    expect(api.skipped, ['2026-12-13', '2026-11-22']);
    expect(api.marked, isEmpty);
    expect(find.text(_everything), findsNothing);
    expect(find.textContaining('to confirm'), findsNothing);
  });

  testWidgets('a skipped day stays Under and leaves the row', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpProgress(tester, api: MarkingApi());
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);

    expect(find.textContaining('to confirm'), findsNothing);
    expect(
      find.bySemanticsLabel('Sunday, December 13, Under, 800 kcal, Skipped'),
      findsOneWidget,
    );
    semantics.dispose();
  });

  testWidgets('a skipped day opens the same sheet, and Skip only closes it', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);

    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, December 13'), findsOneWidget);
    expect(find.text('Add a missed meal'), findsOneWidget);
    await _tapSkip(tester);
    expect(find.text(_everything), findsNothing);

    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await tester.tap(find.text(_everything));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Skip').last);
    await tester.pumpAndSettle();
    expect(find.text(_everything), findsNothing);
    expect(api.skipped.toSet(), {'2026-12-13'});
    expect(api.marked, isEmpty);
    expect(find.textContaining('to confirm'), findsNothing);

    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await tester.tap(find.text(_everything));
    await tester.pumpAndSettle();
    await tester.tap(find.text(_everything).last);
    await tester.pumpAndSettle();
    expect(api.marked, ['2026-12-13']);
    expect(find.text(_everything), findsNothing);
  });

  testWidgets('the day is skipped before the server answers', (tester) async {
    final api = MarkingApi()..gate = Completer<void>();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await _tapSkip(tester);
    await _tapSkip(tester);
    expect(find.text(_everything), findsNothing);
    expect(find.textContaining('to confirm'), findsNothing);
    api.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.textContaining('to confirm'), findsNothing);
  });

  testWidgets('a skip that fails puts the day back and says so', (
    tester,
  ) async {
    final api =
        MarkingApi()
          ..gate = Completer<void>()
          ..refusal = ApiError('NOT_FOUND', 404, false, 'no such route');
    await pumpProgress(tester, api: api);
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);
    expect(find.textContaining('to confirm'), findsNothing);

    api.gate!.complete();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text(_error), findsOneWidget);
    expect(find.text('1 day to confirm'), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 3));

    api
      ..gate = null
      ..refusal = null;
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);
    expect(find.textContaining('to confirm'), findsNothing);
    expect(find.text(_error), findsNothing);
  });

  testWidgets('a repeat skip that fails keeps the first one', (tester) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);

    api.refusal = ApiError('NOT_FOUND', 404, false, 'no such route');
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await _tapSkip(tester);
    expect(find.textContaining('to confirm'), findsNothing);
    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  testWidgets('a double tap skips one day, not two', (tester) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await tester.tap(_skip);
    await tester.pump(const Duration(milliseconds: 80));
    await tester.tap(_skip);
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
    expect(find.text('Sunday, November 22'), findsOneWidget);
  });

  testWidgets('a second tap that beats the next frame skips nothing', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await tester.tap(_skip);
    await tester.tap(_skip);
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
    expect(find.text('Sunday, November 22'), findsOneWidget);
  });

  testWidgets('a double tap on the Skip in the ask skips one day', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await tester.tap(find.text(_everything));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Skip').last);
    await tester.pump(const Duration(milliseconds: 80));
    await tester.tapAt(tester.getCenter(_skip));
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
    await _tapSkip(tester);
    expect(api.skipped, ['2026-12-13', '2026-11-22']);
  });

  testWidgets('a second press held past the lock skips nothing', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await tester.tap(_skip);
    final press = await tester.startGesture(tester.getCenter(_skip));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    await press.up();
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
  });

  testWidgets('a second press that starts in time still skips one day', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await tester.tap(_skip);
    await tester.pump(const Duration(milliseconds: 240));
    final press = await tester.startGesture(tester.getCenter(_skip));
    await tester.pump(const Duration(milliseconds: 90));
    await press.up();
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
    await _tapSkip(tester);
    expect(api.skipped, ['2026-12-13', '2026-11-22']);
  });

  testWidgets('the sheet never shrinks under a double tap', (tester) async {
    final api = MarkingApi();
    final slow = Completer<LoggingDayData>();
    addTearDown(() => slow.complete(const LoggingDayData(persistedMeals: [])));
    await pumpProgress(
      tester,
      api: api,
      day:
          (date) =>
              date == '2026-12-13'
                  ? Future.value(LoggingDayData(persistedMeals: _threeMeals))
                  : slow.future,
    );
    await _openRow(tester);
    final skip = tester.getCenter(_skip);
    final confirm = tester.getCenter(find.text(_everything));

    await tester.tapAt(skip);
    await tester.pump(const Duration(milliseconds: 80));
    await tester.tapAt(skip);
    await tester.pump(const Duration(seconds: 1));

    expect(find.text('Sunday, November 22'), findsOneWidget);
    expect(tester.getCenter(_skip), skip);
    expect(tester.getCenter(find.text(_everything)), confirm);
    expect(api.skipped, ['2026-12-13']);
  });

  testWidgets('Skip still works when Home went away behind the sheet', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);
    await pumpProgress(tester, api: api, homeGone: true);
    await _tapSkip(tester);
    expect(tester.takeException(), isNull);
    expect(api.skipped, ['2026-12-13']);
    expect(find.text('Sunday, November 22'), findsOneWidget);
  });

  testWidgets('the ask offers Skip, and a tap outside goes back', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await _openRow(tester);

    Future<void> ask() async {
      await tester.tap(find.text(_everything));
      await tester.pumpAndSettle();
    }

    await ask();
    expect(
      find.text(
        'This can’t be undone. Skip leaves the day out of your trends.',
      ),
      findsOneWidget,
    );
    expect(find.text('Not now'), findsNothing);
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, December 13'), findsOneWidget);
    expect([...api.skipped, ...api.marked], isEmpty);

    await ask();
    await tester.tap(find.text('Skip').last);
    await tester.pumpAndSettle();
    expect(api.skipped, ['2026-12-13']);
    expect(api.marked, isEmpty);
    expect(find.text('Sunday, November 22'), findsOneWidget);
  });

  for (final (locale, title, skip) in [
    (const Locale('en'), 'Sunday, November 22', 'Skip'),
    (const Locale('vi'), 'Chủ Nhật, 22 tháng 11', 'Bỏ qua'),
  ]) {
    testWidgets('the whole date fits beside $skip at the largest text', (
      tester,
    ) async {
      await pumpProgress(
        tester,
        size: const Size(360, 720),
        locale: locale,
        textScale: 1.3,
        api: MarkingApi(),
      );
      await tester.tap(find.textContaining('90'));
      await tester.pumpAndSettle();
      await tester.tap(find.textContaining(RegExp('to confirm|chờ xác nhận')));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(SheetCapsuleButton, skip));
      await tester.pumpAndSettle();
      final text = tester.renderObject<RenderParagraph>(find.text(title));
      expect(text.didExceedMaxLines, isFalse);
      expect(
        tester.getRect(find.text(title)).right,
        lessThan(tester.getRect(find.text(skip)).left),
      );
      expect(tester.takeException(), isNull);
    });
  }
}
