import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/widgets/sheets/manual/add/manual_search_results.dart';
import 'package:kallo_mobile/models/nutrition/ingredient.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../app_fonts.dart';
import 'manual_harness.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  Future<void> tap(WidgetTester tester, Finder finder) async {
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  Finder retry() => find.widgetWithText(CupertinoButton, 'Try again');

  Future<void> openSearch(WidgetTester tester, FakeManualApi api) async {
    sizeTo(tester, const Size(390, 844));
    await openManualSheet(tester, api);
    await tap(tester, find.text('Add ingredient'));
  }

  testWidgets('a failed query retries the same text and lands its results', (
    tester,
  ) async {
    final api = FakeManualApi();
    await openSearch(tester, api);
    api.failSearches = 1;

    await search(tester, 'ức gà');
    expect(find.text('Couldn’t search for foods.'), findsOneWidget);
    expect(
      tester.widget<Text>(find.text('Couldn’t search for foods.')).style?.color,
      KalloColors.danger,
    );
    expect(retry(), findsOneWidget);
    expect(
      tester.getCenter(retry()).dy,
      greaterThan(
        tester.getRect(find.text('Couldn’t search for foods.')).bottom,
      ),
    );
    expect(find.text('No foods found'), findsNothing);
    expect(find.text('Something went wrong'), findsNothing);

    await tap(tester, retry());
    expect(api.queries.where((q) => q == 'ức gà'), hasLength(2));
    expect(find.text('Ức gà hầm, bỏ da'), findsOneWidget);
    expect(find.text('Couldn’t search for foods.'), findsNothing);
    expect(retry(), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField).last).controller!.text,
      'ức gà',
    );
  });

  testWidgets('failed recents say so and retry back to the list', (
    tester,
  ) async {
    final api = FakeManualApi(failSearches: 1);
    await openSearch(tester, api);

    expect(find.text('Couldn’t load recent foods.'), findsOneWidget);
    expect(find.text('Search to add foods'), findsNothing);

    await tap(tester, retry());
    expect(api.queries.where((q) => q.isEmpty), hasLength(2));
    expect(find.text('Cơm trắng'), findsOneWidget);
    expect(find.text('Couldn’t load recent foods.'), findsNothing);
  });

  testWidgets('a retry in flight is busy and sends one request', (
    tester,
  ) async {
    final api = FakeManualApi(searchDelay: const Duration(seconds: 1));
    await openSearch(tester, api);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    api.failSearches = 1;

    await tester.enterText(find.byType(TextField).last, 'ức gà');
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(retry(), findsOneWidget);

    await tester.tap(retry());
    await tester.pump();
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    await tester.tap(retry(), warnIfMissed: false);
    await tester.pump();
    expect(api.queries.where((q) => q == 'ức gà'), hasLength(2));

    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(api.queries.where((q) => q == 'ức gà'), hasLength(2));
    expect(find.text('Ức gà hầm, bỏ da'), findsOneWidget);
  });

  testWidgets('new text hides the old failure and its retry', (tester) async {
    final api = FakeManualApi();
    await openSearch(tester, api);
    api.failSearches = 1;
    await search(tester, 'ức gà');
    expect(retry(), findsOneWidget);

    await tester.enterText(find.byType(TextField).last, 'xyz');
    await tester.pump(const Duration(milliseconds: 100));
    expect(retry(), findsNothing);
    expect(find.text('Couldn’t search for foods.'), findsNothing);
    expect(find.text('Searching...'), findsOneWidget);

    await tester.pump(const Duration(milliseconds: 350));
    await tester.pumpAndSettle();
    expect(find.text('No foods found'), findsOneWidget);
  });

  testWidgets('rows from this query stay under a failed refresh', (
    tester,
  ) async {
    final rows = [IngredientSearchResult.fromJson(rice)];
    final failed = AsyncError<List<IngredientSearchResult>>(
      Exception('offline'),
      StackTrace.empty,
    ).copyWithPrevious(AsyncData(rows));
    var retries = 0;
    sizeTo(tester, const Size(390, 844));
    await tester.pumpWidget(
      wrapManual(
        ManualSearchResults(
          query: 'cơm',
          resultsAsync: failed,
          itemFor: (_) => null,
          onPick: (_) {},
          onRetry: () => retries++,
        ),
        FakeManualApi(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Couldn’t search for foods.'), findsOneWidget);
    expect(find.text('Cơm trắng'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Couldn’t search for foods.')).dy,
      lessThan(tester.getTopLeft(find.text('Cơm trắng')).dy),
    );
    await tap(tester, retry());
    expect(retries, 1);
  });
}
