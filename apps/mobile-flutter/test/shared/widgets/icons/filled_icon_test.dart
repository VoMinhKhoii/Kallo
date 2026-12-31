import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

import '../../../app_fonts.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadIconFonts);

  testWidgets('uses the package face with the caller’s label, size and tint', (
    tester,
  ) async {
    const tint = Color(0xff654321);
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: IconTheme(
            data: IconThemeData(color: tint, size: KalloIcons.tertiary),
            child: Icon(FilledIcons.users, semanticLabel: 'People'),
          ),
        ),
      ),
    );
    expect(find.bySemanticsLabel('People'), findsOneWidget);
    expect(
      tester.getSize(find.byIcon(FilledIcons.users)),
      const Size.square(18),
    );
    final text = tester.widget<RichText>(find.byType(RichText));
    expect(text.text.style?.fontFamily, 'packages/kallo_icons/KalloFilled');
    expect(text.text.style?.color, tint);
  });

  testWidgets('paints real cutouts in the navigation and utility glyphs', (
    tester,
  ) async {
    const examples = [
      (FilledIcons.house, 5, 17, 12, 17),
      (FilledIcons.users, 9, 7, 9, 12),
      (FilledIcons.apple, 12, 13, 3, 3),
      (FilledIcons.pencilLine, 9, 15, 18, 6),
      (FilledIcons.diamondPlus, 9, 9, 12, 12),
      (FilledIcons.ticketPlus, 5, 11, 12, 12),
      (FilledIcons.camera, 12, 13, 12, 9),
      (FilledIcons.cameraOff, 10, 13, 8, 13),
      (FilledIcons.radioOff, 13, 10, 8, 12),
      (FilledIcons.beerOff, 9, 15, 7, 16),
      (FilledIcons.shrimpOff, 9, 14, 17, 10),
      (FilledIcons.webhookOff, 18, 11, 18, 14),
      (FilledIcons.brainCog, 11, 11, 10, 9),
      (FilledIcons.packageSearch, 14, 17, 17, 18),
      (FilledIcons.handGrab, 17, 8, 19, 9),
      (FilledIcons.circleCheck, 12, 6, 10, 14),
    ];
    const key = ValueKey('glyph');
    for (final (glyph, x, y, gapX, gapY) in examples) {
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: Center(
            child: RepaintBoundary(
              key: key,
              child: Icon(glyph, size: 24, color: const Color(0xffff0000)),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final surface = tester.renderObject<RenderRepaintBoundary>(
        find.byKey(key),
      );
      final bytes = await tester.runAsync(() async {
        final image = await surface.toImage();
        try {
          return await image.toByteData(format: ui.ImageByteFormat.rawRgba);
        } finally {
          image.dispose();
        }
      });
      final ink = (y * 24 + x) * 4;
      expect(bytes!.getUint8(ink), greaterThan(215));
      expect(bytes.getUint8(ink + 1), 0);
      expect(bytes.getUint8(ink + 3), greaterThan(215));
      expect(
        bytes.getUint8((gapY * 24 + gapX) * 4 + 3),
        lessThan(42),
        reason: '$glyph cutout',
      );
    }
  });
}
