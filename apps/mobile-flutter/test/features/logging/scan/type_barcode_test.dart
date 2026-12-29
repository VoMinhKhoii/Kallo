import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/scan/panel/type_barcode.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  const placeholder = '0000 0000 0000 00';
  const gtin14 = '89385078491312';

  Future<void> pumpPanel(
    WidgetTester tester, {
    required double screenWidth,
    double textScale = 1,
  }) async {
    tester.view.physicalSize = Size(screenWidth * 2, 1136);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      EasyLocalization(
        supportedLocales: const [Locale('en')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                builder:
                    (context, child) => MediaQuery(
                      data: MediaQuery.of(
                        context,
                      ).copyWith(textScaler: TextScaler.linear(textScale)),
                      child: child!,
                    ),
                home: Scaffold(
                  body: Align(
                    alignment: Alignment.bottomCenter,
                    child: TypeBarcodePanel(
                      onBack: () {},
                      onLookUp: (_) {},
                      searching: false,
                    ),
                  ),
                ),
              ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  RenderEditable editable(WidgetTester tester) =>
      tester.state<EditableTextState>(find.byType(EditableText)).renderEditable;

  double digitSize(WidgetTester tester) =>
      tester.widget<EditableText>(find.byType(EditableText)).style.fontSize!;

  void expectWholeCodeShows(WidgetTester tester) {
    final field = editable(tester);
    expect(field.offset.pixels, 0);
    expect(
      field.getMaxIntrinsicWidth(double.infinity),
      lessThanOrEqualTo(field.size.width),
    );
  }

  testWidgets(
    'a 320pt screen shows the placeholder and a typed GTIN-14 whole',
    (tester) async {
      await pumpPanel(tester, screenWidth: 320);
      expect(tester.takeException(), isNull);
      final hint = tester.renderObject<RenderParagraph>(find.text(placeholder));
      expect(hint.didExceedMaxLines, isFalse);
      expect(
        tester.getRect(find.text(placeholder)).width,
        lessThanOrEqualTo(editable(tester).size.width),
      );

      await tester.enterText(find.byType(EditableText), gtin14);
      await tester.pumpAndSettle();
      expect(find.text('8938 5078 4913 12'), findsOneWidget);
      expectWholeCodeShows(tester);
      expect(digitSize(tester), lessThan(32));
    },
  );

  testWidgets('a phone-width screen keeps the 32pt digits', (tester) async {
    await pumpPanel(tester, screenWidth: 390);
    expect(digitSize(tester), 32);
    await tester.enterText(find.byType(EditableText), gtin14);
    await tester.pumpAndSettle();
    expectWholeCodeShows(tester);
  });

  testWidgets('a code edited mid-way stays grouped on a 320pt screen', (
    tester,
  ) async {
    await pumpPanel(tester, screenWidth: 320);
    await tester.enterText(find.byType(EditableText), gtin14);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(EditableText), '8938 5078 491');
    await tester.pumpAndSettle();
    expect(find.text('8938 5078 491'), findsOneWidget);
    expectWholeCodeShows(tester);
  });

  testWidgets('large text keeps its size and scrolls to the caret', (
    tester,
  ) async {
    await pumpPanel(tester, screenWidth: 320, textScale: 2);
    final size = digitSize(tester);
    await tester.enterText(find.byType(EditableText), gtin14);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(digitSize(tester), size);
    expect(find.text('8938 5078 4913 12'), findsOneWidget);
    final field = editable(tester);
    expect(
      field.getMaxIntrinsicWidth(double.infinity),
      greaterThan(field.size.width),
    );
    expect(field.offset.pixels, greaterThan(0));
  });
}
