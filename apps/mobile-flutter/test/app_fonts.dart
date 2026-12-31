import 'dart:async';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Every weight `pubspec.yaml` declares. Loading only 400/500 (as this did
/// until 2026-09-13) does not fail — Flutter silently picks the nearest loaded
/// face — so a w600 title renders as Medium, which is both the wrong advance
/// for a width assertion and the wrong rasterisation for a golden.
/// Under-loading is invisible until something compares pixels, which is why
/// `app_fonts_test.dart` asserts this list against the pubspec rather than
/// trusting this comment.
const appFontWeights = ['Regular', 'Medium', 'SemiBold', 'Bold'];

/// Loads the app's real bundled font into the test binding.
///
/// **Call this in any test that measures or asserts on text WIDTH.** Without
/// it `flutter_test` renders every glyph in a placeholder font whose advance is
/// roughly 1em, so a 12pt "500 g" measures ~61pt instead of its real ~36pt.
/// That is not a small error — it is large enough to invent layout bugs that do
/// not exist (and, in the other direction, to hide ones that do). A grill pass
/// on the portion picker reported a fabricated clipping bug for exactly this
/// reason before the font was loaded.
///
/// Height assertions are safe without it: the calm type tokens all set an
/// explicit `height` multiplier, so line boxes are font-independent.
Future<void> loadAppFonts() async {
  final loader = FontLoader('BeVietnamPro');
  for (final weight in appFontWeights) {
    loader.addFont(
      rootBundle.load('assets/google_fonts/BeVietnamPro-$weight.ttf'),
    );
  }
  await loader.load();
}

Future<void> loadIconFonts() async {
  for (final weight in [300, 400]) {
    const package = 'packages/lucide_icons_flutter';
    await (FontLoader('$package/Lucide$weight')..addFont(
      rootBundle.load('$package/assets/build_font/LucideVariable-w$weight.ttf'),
    )).load();
  }
  const package = 'packages/kallo_icons';
  await (FontLoader('$package/KalloFilled')
    ..addFont(rootBundle.load('$package/assets/KalloFilled.ttf'))).load();
}
