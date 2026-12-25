import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/auth/widgets/auth_text_field.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

BorderSide _themeFocusSide() =>
    (KalloTheme.build().inputDecorationTheme.focusedBorder!
            as OutlineInputBorder)
        .borderSide;

Future<Border> _focusedAuthBorder(WidgetTester tester) async {
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: AuthTextField(
          controller: TextEditingController(),
          label: 'Email',
          placeholder: 'you@example.com',
        ),
      ),
    ),
  );
  await tester.tap(find.byType(TextField));
  await tester.pumpAndSettle();
  final box = tester.widget<AnimatedContainer>(find.byType(AnimatedContainer));
  return (box.decoration! as BoxDecoration).border! as Border;
}

void main() {
  tearDown(() => debugDefaultTargetPlatformOverride = null);

  group('iOS: focus shows the caret only', () {
    setUp(() => debugDefaultTargetPlatformOverride = TargetPlatform.iOS);

    test('the theme keeps the resting hairline on focus', () {
      final side = _themeFocusSide();
      expect(side.color, KalloColors.border);
      expect(side.width, 1);
      debugDefaultTargetPlatformOverride = null;
    });

    testWidgets('the auth field keeps the resting hairline on focus', (
      tester,
    ) async {
      final border = await _focusedAuthBorder(tester);
      expect(border.top.color, KalloColors.border);
      expect(border.top.width, 1);
      debugDefaultTargetPlatformOverride = null;
    });
  });

  group('Android: focus darkens the hairline, still 1px', () {
    setUp(() => debugDefaultTargetPlatformOverride = TargetPlatform.android);

    test('the theme darkens the border to ink at 30%', () {
      final side = _themeFocusSide();
      expect(side.color, KalloColors.text30);
      expect(side.width, 1);
      debugDefaultTargetPlatformOverride = null;
    });

    testWidgets('the auth field darkens the border to ink at 30%', (
      tester,
    ) async {
      final border = await _focusedAuthBorder(tester);
      expect(border.top.color, KalloColors.text30);
      expect(border.top.width, 1);
      debugDefaultTargetPlatformOverride = null;
    });
  });
}
