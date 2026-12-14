import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input_controls.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

void main() {
  test(
    'navigation, primary actions, secondary actions and data share one scale',
    () {
      expect(
        [
          KalloIcons.primary,
          KalloIcons.action,
          KalloIcons.tertiary,
          KalloIcons.data,
        ],
        [24, 20, 18, 14],
      );
    },
  );

  testWidgets('send and stop keep the same target when the glyph changes', (
    tester,
  ) async {
    for (final (glyph, size) in [
      (LucideIcons.arrowUp400, 20.0),
      (LucideIcons.square300, 14.0),
    ]) {
      await tester.pumpWidget(
        MaterialApp(
          home: Center(
            child: ComposerActionButton(
              icon: glyph,
              label: 'Action',
              onTap: () {},
            ),
          ),
        ),
      );
      expect(tester.getSize(find.byIcon(glyph)), Size.square(size));
      expect(
        tester.getSize(find.byType(ComposerActionButton)),
        const Size.square(44),
      );
    }
  });
}
