import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/icons/filled_icon.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

void main() {
  testWidgets('uses Kallo ink and primary size for a decorative glyph', (
    tester,
  ) async {
    await tester.pumpWidget(const Center(child: FilledIcon(FilledIcons.house)));
    final image = tester.widget<SvgPicture>(find.byType(SvgPicture));
    expect(image.width, KalloIcons.primary);
    expect(image.height, KalloIcons.primary);
    expect(
      image.colorFilter,
      ColorFilter.mode(KalloColors.text, BlendMode.srcIn),
    );
    expect(image.excludeFromSemantics, isTrue);
    expect(image.semanticsLabel, isNull);
  });

  testWidgets('passes on a label, size and tint, and reuses the warmed SVG', (
    tester,
  ) async {
    svg.cache.clear();
    FilledIcons.users.precache();
    expect(svg.cache.count, 1);
    const tint = Color(0xff654321);
    await tester.pumpWidget(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Center(
          child: FilledIcon(
            FilledIcons.users,
            size: KalloIcons.tertiary,
            semanticsLabel: 'People',
            color: tint,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final image = tester.widget<SvgPicture>(find.byType(SvgPicture));
    expect(image.width, 18);
    expect(image.height, 18);
    expect(image.colorFilter, const ColorFilter.mode(tint, BlendMode.srcIn));
    expect(image.semanticsLabel, 'People');
    expect(image.excludeFromSemantics, isFalse);
    expect(svg.cache.count, 1);
  });

  testWidgets('paints real cutouts in the navigation and utility glyphs', (
    tester,
  ) async {
    const examples = [
      (FilledIcons.house, 5, 17, 12, 17),
      (FilledIcons.users, 9, 7, 9, 13),
      (FilledIcons.apple, 12, 13, 3, 3),
      (FilledIcons.pencilLine, 9, 15, 17, 7),
      (FilledIcons.camera, 12, 13, 12, 9),
      (FilledIcons.circleCheck, 12, 6, 10, 14),
    ];
    const key = ValueKey('glyph');
    for (final (glyph, x, y, gapX, gapY) in examples) {
      await tester.pumpWidget(
        Center(
          child: RepaintBoundary(
            key: key,
            child: FilledIcon(glyph, color: const Color(0xffff0000)),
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
      expect(bytes.getUint8((gapY * 24 + gapX) * 4 + 3), lessThan(42));
    }
  });
}
