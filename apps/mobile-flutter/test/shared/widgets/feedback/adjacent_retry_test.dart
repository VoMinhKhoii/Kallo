import 'dart:convert';
import 'dart:io';

import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/theme/calm_tokens.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

const _messageKeys = [
  'logging.relog.searchFailed',
  'dashboard.adherenceHeatmap.dayDialog.loadError',
  'groups.switcher.loadError',
  'groups.invites.loadError',
  'settings.account.loadError',
  'settings.aiConsent.unknown',
  'settings.sharing.unknown',
];

Future<void> _pump(
  WidgetTester tester,
  Widget child, {
  double width = 390,
  double textScale = 1,
}) async {
  tester.view
    ..physicalSize = Size(width, 844)
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      builder:
          (context, page) => MediaQuery.withClampedTextScaling(
            minScaleFactor: textScale,
            maxScaleFactor: textScale,
            child: page!,
          ),
      home: Scaffold(body: Center(child: child)),
    ),
  );
}

String _string(String locale, String key) {
  Object? node = json.decode(
    File('assets/l10n/$locale.json').readAsStringSync(),
  );
  for (final part in key.split('.')) {
    node = (node! as Map<String, dynamic>)[part];
  }
  return node! as String;
}

RenderParagraph _paragraph(WidgetTester tester) =>
    tester
        .renderObjectList<RenderParagraph>(
          find.descendant(
            of: find.byType(AdjacentRetry),
            matching: find.byType(RichText),
          ),
        )
        .first;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpTranslations();
  setUpAll(loadAppFonts);

  testWidgets('the action sits 8pt after the message on one baseline', (
    tester,
  ) async {
    const message = 'Couldn’t load groups.';
    await _pump(tester, AdjacentRetry(message: message, onRetry: () {}));

    final paragraph = _paragraph(tester);
    final origin = paragraph.localToGlobal(Offset.zero);
    final end =
        paragraph
            .getBoxesForSelection(
              const TextSelection(baseOffset: 0, extentOffset: message.length),
            )
            .last
            .right;
    final action = tester.getRect(find.text('Try again'));
    expect(action.left - origin.dx - end, closeTo(8, 0.2));
    expect(action.top, closeTo(origin.dy, 0.5));

    final style = tester.widget<Text>(find.text('Try again')).style!;
    expect(style.color, kInk);
    expect(style.fontWeight, FontWeight.w600);
    expect(style.decoration, TextDecoration.underline);
    expect(_messageColor(tester), KalloColors.danger);
    expect(
      tester.getSize(find.byType(AdjacentRetry)).height,
      greaterThanOrEqualTo(44),
    );
  });

  testWidgets('a foreground colours the message and the action', (
    tester,
  ) async {
    await _pump(
      tester,
      AdjacentRetry(
        message: 'Couldn’t load past meals.',
        foreground: KalloColors.bandForeground,
        onRetry: () {},
      ),
    );
    expect(_messageColor(tester), KalloColors.bandForeground);
    expect(
      tester.widget<Text>(find.text('Try again')).style?.color,
      KalloColors.bandForeground,
    );
  });

  testWidgets('busy keeps the message, replaces the action and takes no taps', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    var taps = 0;
    Widget build({required bool busy}) => AdjacentRetry(
      message: 'Couldn’t load groups.',
      busy: busy,
      onRetry: () => taps++,
    );
    await _pump(tester, build(busy: false));
    final size = tester.getSize(find.byType(AdjacentRetry));
    expect(
      tester.getSemantics(find.byType(AdjacentRetry)),
      matchesSemantics(
        label: 'Couldn’t load groups. Try again',
        isButton: true,
        isLiveRegion: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
      ),
    );
    await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
    await tester.tap(find.text('Try again'));
    expect(taps, 1);

    await _pump(tester, build(busy: true));
    expect(find.textContaining('Couldn’t load groups.'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(tester.getSize(find.byType(AdjacentRetry)), size);
    await tester.tap(find.byType(AdjacentRetry));
    expect(taps, 1);
    expect(
      tester.getSemantics(find.byType(AdjacentRetry)),
      matchesSemantics(
        label: 'Couldn’t load groups. Try again',
        isButton: true,
        isLiveRegion: true,
        hasEnabledState: true,
      ),
    );
    semantics.dispose();
  });

  for (final locale in ['en', 'vi']) {
    for (final scale in [1.0, 1.3]) {
      testWidgets('$locale at ${scale}x fits a 320pt phone', (tester) async {
        for (final key in _messageKeys) {
          final settings = key.startsWith('settings.');
          final preference = settings && key.endsWith('unknown');
          final action = _string(
            locale,
            preference
                ? key.replaceFirst('unknown', 'checkAgain')
                : 'common.retry',
          );
          final retry = AdjacentRetry(
            message: _string(locale, key),
            action: action,
            padding: preference ? ListRow.statusPadding : EdgeInsets.zero,
            onRetry: () {},
          );
          await _pump(
            tester,
            Padding(
              padding: EdgeInsets.symmetric(horizontal: settings ? 28 : 24),
              child:
                  settings
                      ? ListRow(
                        icon: Icons.key,
                        label: preference ? 'Label' : null,
                        status: retry,
                      )
                      : retry,
            ),
            width: 320,
            textScale: scale,
          );
          expect(tester.takeException(), isNull, reason: key);
          final block = tester.getRect(find.byType(AdjacentRetry));
          final label = tester.getRect(find.text(action));
          expect(block.height, greaterThanOrEqualTo(44), reason: key);
          expect(label.left, greaterThanOrEqualTo(block.left), reason: key);
          expect(label.right, lessThanOrEqualTo(block.right), reason: key);
          expect(block.right, lessThanOrEqualTo(320 - 24), reason: key);
          expect(label.height, lessThan(17.5 * scale + 1), reason: key);
        }
      });
    }
  }

  testWidgets('a wrapped action starts flush with the message', (tester) async {
    await _pump(
      tester,
      SizedBox(
        width: 150,
        child: Align(
          alignment: Alignment.centerLeft,
          child: AdjacentRetry(
            message: 'Couldn’t load groups.',
            onRetry: () {},
          ),
        ),
      ),
    );
    expect(
      tester.getTopLeft(find.text('Try again')).dx,
      closeTo(tester.getTopLeft(find.byType(AdjacentRetry)).dx, 0.5),
    );
  });
}

Color? _messageColor(WidgetTester tester) =>
    tester
        .widget<Text>(
          find
              .descendant(
                of: find.byType(AdjacentRetry),
                matching: find.byType(Text),
              )
              .first,
        )
        .textSpan
        ?.style
        ?.color;
