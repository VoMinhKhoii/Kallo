import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/action_button.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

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
    for (final stops in [false, true]) {
      await tester.pumpWidget(
        MaterialApp(
          home: Center(child: ComposerActionButton(stops: stops, onTap: () {})),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.byIcon(FilledIcons.arrowUp), findsWidgets);
      expect(
        find.byIcon(FilledIcons.square),
        stops ? findsOneWidget : findsNothing,
      );
      expect(
        tester.getSize(find.byType(ComposerActionButton)),
        const Size.square(44),
      );
    }
  });
}
