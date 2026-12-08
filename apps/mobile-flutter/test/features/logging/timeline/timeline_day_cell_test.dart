import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

import 'package:kallo_mobile/features/logging/data/logging_keys.dart';
import 'package:kallo_mobile/features/logging/widgets/timeline/timeline_day_cell.dart';

Future<List<String>> _tapDay(
  WidgetTester tester, {
  required String date,
  required String stripToday,
}) async {
  final picked = <String>[];
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: TimelineDayCell(
          date: date,
          today: stripToday,
          selectedDate: addDays(stripToday, -1),
          hasMeal: false,
          weekday: DateFormat('EEE', 'en'),
          onSelect: picked.add,
        ),
      ),
    ),
  );
  await tester.tap(find.byType(TimelineDayCell));
  await tester.pumpAndSettle();
  return picked;
}

void main() {
  setUpAll(() => initializeDateFormatting('en'));

  testWidgets('a day that has not started cannot be picked', (tester) async {
    final today = todayDateString();
    final tomorrow = addDays(today, 1);

    expect(await _tapDay(tester, date: tomorrow, stripToday: today), isEmpty);
    expect(find.semantics.byAction(SemanticsAction.tap), findsNothing);
  });

  testWidgets('today can be picked', (tester) async {
    final today = todayDateString();

    expect(await _tapDay(tester, date: today, stripToday: today), [today]);
    expect(find.semantics.byAction(SemanticsAction.tap), findsOne);
  });

  testWidgets('a strip left open since yesterday still picks the new day', (
    tester,
  ) async {
    final today = todayDateString();
    final yesterday = addDays(today, -1);

    expect(await _tapDay(tester, date: today, stripToday: yesterday), [today]);
  });
}
