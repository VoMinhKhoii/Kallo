import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/widgets/relog/relog_picker_section.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

class _HistoryApi extends ApiClient {
  final paths = <String>[];
  bool offline = true;
  Completer<void>? gate;

  @override
  Future<T> get<T>(String path) async {
    paths.add(path);
    await gate?.future;
    if (offline) throw StateError('offline');
    return {'dishes': <Object?>[], 'meals': <Object?>[]} as T;
  }
}

Future<void> _pump(WidgetTester tester, _HistoryApi api, String locale) async {
  tester.view
    ..physicalSize = const Size(320, 640)
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [apiClientProvider.overrideWithValue(api)],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: Locale(locale),
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: RelogPickerSection(
                    userId: 'u1',
                    query: 'phở bò',
                    onSelect: (_) {},
                    onDismiss: () {},
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  for (final (locale, failed, empty) in [
    ('en', 'Couldn’t load past meals.', 'No dishes found'),
    ('vi', 'Không tải được các bữa ăn trước.', 'Không tìm thấy món nào'),
  ]) {
    testWidgets('$locale: a failed lookup retries the same search once', (
      tester,
    ) async {
      final api = _HistoryApi();
      await _pump(tester, api, locale);
      expect(tester.takeException(), isNull);
      expect(find.textContaining(failed), findsOneWidget);
      expect(find.text(empty), findsNothing);

      api
        ..offline = false
        ..gate = Completer<void>();
      await tester.tap(find.byType(AdjacentRetry));
      await tester.pump();
      expect(find.textContaining(failed), findsOneWidget);
      expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
      await tester.tap(find.byType(AdjacentRetry));
      await tester.pump();
      expect(api.paths, hasLength(2));
      expect(api.paths.last, api.paths.first);
      expect(api.paths.last, contains(Uri.encodeQueryComponent('phở bò')));

      api.gate!.complete();
      await tester.pumpAndSettle();
      expect(find.text(empty), findsOneWidget);
      expect(find.byType(AdjacentRetry), findsNothing);
    });
  }
}
