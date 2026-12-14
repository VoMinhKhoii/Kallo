import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_action_row.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input_controls.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../l10n_test_loader.dart';

void main() {
  setUpTranslations();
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
    for (final (analyzing, glyph, size) in [
      (false, LucideIcons.arrowUp400, 20.0),
      (true, LucideIcons.square300, 14.0),
    ]) {
      await tester.pumpWidget(
        MaterialApp(
          home: Center(
            child: ComposerActionRow(
              analyzing: analyzing,
              canSubmit: !analyzing,
              modeIcon: null,
              modeLabel: null,
              modeDetail: null,
              onModePressed: null,
              onBarcodePressed: null,
              onCancel: () {},
              onSubmit: () {},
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
