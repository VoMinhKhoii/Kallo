import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_add_button.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';
import 'package:kallo_mobile/theme/kallo_palette.dart';

import '../../l10n_test_loader.dart';

void main() {
  setUpTranslations();

  testWidgets('text scrolling behind Add cannot show through its rim', (
    tester,
  ) async {
    final previous = KalloPalette.currentId;
    KalloPalette.apply(KalloPaletteId.aurora);
    addTearDown(() => KalloPalette.apply(previous));
    final key = GlobalKey();
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          home: Center(
            child: RepaintBoundary(
              key: key,
              child: const ColoredBox(
                color: Colors.green,
                child: Padding(
                  padding: EdgeInsets.all(8),
                  child: PillNavAddButton(axis: Axis.horizontal),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final boundary = tester.renderObject<RenderRepaintBoundary>(
      find.byKey(key),
    );
    final image = (await tester.runAsync(() => boundary.toImage()))!;
    addTearDown(image.dispose);
    final pixels = await tester.runAsync(
      () => image.toByteData(format: ui.ImageByteFormat.rawRgba),
    );
    final center = image.width ~/ 2;
    Color pixel(int x, int y) {
      final i = 4 * (image.width * y + x);
      return Color.fromARGB(
        pixels!.getUint8(i + 3),
        pixels.getUint8(i),
        pixels.getUint8(i + 1),
        pixels.getUint8(i + 2),
      );
    }

    expect(pixel(center, center + 30), KalloColors.surface);
    expect(pixel(center - 30, center), KalloColors.surface);
    expect(pixel(center + 30, center), KalloColors.surface);
    expect(pixel(center, center + 34), Colors.green.shade500);
  });
}
