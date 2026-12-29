import 'package:easy_localization/easy_localization.dart' hide TextDirection;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';
import 'package:kallo_mobile/features/privacy/widgets/auto_share_dialog.dart';
import 'package:kallo_mobile/features/privacy/widgets/choice_dialog.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_alert_surface.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';

Future<void> _open(
  WidgetTester tester, {
  required Locale locale,
  required double width,
  required double scale,
  required Future<Object?> Function(BuildContext) show,
}) async {
  tester.view.physicalSize = Size(width, 700);
  tester.view.devicePixelRatio = 1.0;
  tester.platformDispatcher.textScaleFactorTestValue = scale;
  addTearDown(tester.view.reset);
  addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [currentSessionProvider.overrideWith((ref) => null)],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                theme: kalloAppTheme(),
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: Builder(
                    builder:
                        (context) => TextButton(
                          onPressed: () => show(context),
                          child: const Text('open'),
                        ),
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

void _expectTitleFillsTheCard(WidgetTester tester, String title) {
  final card = tester.getRect(find.byKey(kChoiceDialogSurface));
  final available = card.width - 2 * kKalloAlertTextInset;
  final paragraph = tester.renderObject<RenderParagraph>(find.text(title));
  final titleRect = tester.getRect(find.text(title));

  expect(paragraph.maxLines, isNull);
  expect(paragraph.overflow, TextOverflow.clip);
  expect(paragraph.didExceedMaxLines, isFalse);
  expect(titleRect.left, closeTo(card.left + kKalloAlertTextInset, 0.01));
  expect(paragraph.size.width, lessThanOrEqualTo(available + 0.01));

  final painter = TextPainter(
    text: paragraph.text,
    textDirection: TextDirection.ltr,
    textScaler: paragraph.textScaler,
  )..layout(maxWidth: available);
  final lines = painter.computeLineMetrics();
  if (lines.length > 1) {
    expect(paragraph.size.width, closeTo(available, 0.01));
    final nextLineStart = painter.getPositionForOffset(
      Offset(0, lines[1].baseline),
    );
    final word = painter.getWordBoundary(nextLineStart);
    final wordWidth =
        (TextPainter(
          text: TextSpan(
            text: title.substring(word.start, word.end),
            style: paragraph.text.style,
          ),
          textDirection: TextDirection.ltr,
          textScaler: paragraph.textScaler,
        )..layout()).width;
    expect(lines.first.width + wordWidth, greaterThan(available * 0.9));
  }
  painter.dispose();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  const cases = [
    (
      Locale('en'),
      'Estimate calories with AI?',
      'Auto-share meals with your circle?',
    ),
    (
      Locale('vi'),
      'Ước tính calo bằng AI?',
      'Tự động chia sẻ bữa ăn với vòng kết nối?',
    ),
  ];

  for (final (locale, aiTitle, shareTitle) in cases) {
    for (final width in [320.0, 390.0]) {
      for (final scale in [1.0, 1.3]) {
        final label = '${locale.languageCode} ${width.toInt()}pt x$scale';

        testWidgets('AI dialog title uses the full text width ($label)', (
          tester,
        ) async {
          await _open(
            tester,
            locale: locale,
            width: width,
            scale: scale,
            show: showAiConsentDialog,
          );
          expect(tester.takeException(), isNull);
          final card = tester.getRect(find.byKey(kChoiceDialogSurface));
          expect(card.width, kalloAlertWidth(width));
          expect(card.center.dx, closeTo(width / 2, 0.01));
          _expectTitleFillsTheCard(tester, aiTitle);
        });

        testWidgets('sharing dialog title uses the full text width ($label)', (
          tester,
        ) async {
          await _open(
            tester,
            locale: locale,
            width: width,
            scale: scale,
            show: showAutoShareDialog,
          );
          expect(tester.takeException(), isNull);
          _expectTitleFillsTheCard(tester, shareTitle);
          final enable = tester.getRect(
            find.text(
              locale.languageCode == 'en'
                  ? 'Enable auto-sharing'
                  : 'Bật tự động chia sẻ',
            ),
          );
          final keep = tester.getRect(
            find.text(
              locale.languageCode == 'en'
                  ? 'Keep meals private'
                  : 'Giữ bữa ăn riêng tư',
            ),
          );
          expect(enable.top, lessThan(keep.top));
        });
      }
    }
  }
}
