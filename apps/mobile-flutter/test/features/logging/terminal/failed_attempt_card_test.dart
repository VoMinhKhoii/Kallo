import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/terminal/failed_attempt_card.dart';
import 'package:kallo_mobile/features/logging/widgets/terminal/terminal_card_buttons.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../l10n_test_loader.dart';

Widget _wrap({
  required bool retryable,
  bool dailyLimit = false,
  String? rateLimitMessage,
  Locale locale = const Locale('en'),
  VoidCallback? onRetry,
  VoidCallback? onDiscard,
}) => EasyLocalization(
  supportedLocales: const [Locale('en'), Locale('vi')],
  startLocale: locale,
  path: 'assets/l10n',
  fallbackLocale: const Locale('en'),
  assetLoader: const FsL10nLoader(),
  child: Builder(
    builder:
        (context) => MaterialApp(
          localizationsDelegates: context.localizationDelegates,
          supportedLocales: context.supportedLocales,
          locale: context.locale,
          home: Scaffold(
            body: FailedAttemptCard(
              rawInput: 'phở bò tái nạm',
              retryable: retryable,
              dailyLimit: dailyLimit,
              rateLimitMessage: rateLimitMessage,
              onRetry: onRetry ?? () {},
              onDiscard: onDiscard ?? () {},
            ),
          ),
        ),
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('a retryable failure says so plainly and offers Try again', (
    tester,
  ) async {
    var retried = 0;
    await tester.pumpWidget(_wrap(retryable: true, onRetry: () => retried++));
    await tester.pumpAndSettle();

    expect(find.text('phở bò tái nạm'), findsOneWidget);
    expect(find.text('Couldn’t analyze this meal.'), findsOneWidget);
    expect(find.textContaining('safe'), findsNothing);

    await tester.tap(find.text('Try again'));
    expect(retried, 1);
  });

  testWidgets('the explanation is red and the two actions share the row', (
    tester,
  ) async {
    var discarded = 0;
    await tester.pumpWidget(
      _wrap(retryable: true, onDiscard: () => discarded++),
    );
    await tester.pumpAndSettle();

    final explanation = tester.widget<Text>(
      find.text('Couldn’t analyze this meal.'),
    );
    expect(explanation.style?.color, KalloColors.danger);
    final retryBox = tester.getRect(
      find.ancestor(
        of: find.text('Try again'),
        matching: find.byType(TerminalTextAction),
      ),
    );
    final discardBox = tester.getRect(
      find.ancestor(
        of: find.text('Discard'),
        matching: find.byType(TerminalTextAction),
      ),
    );
    expect(retryBox.width, closeTo(discardBox.width, 0.5));
    expect(retryBox.height, greaterThanOrEqualTo(44));

    await tester.tap(find.text('Discard'));
    expect(discarded, 1);
  });

  testWidgets('a used-up daily allowance explains itself with no Try again', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(retryable: true, dailyLimit: true));
    await tester.pumpAndSettle();

    expect(
      find.text('Daily AI limit reached. You can use AI again tomorrow.'),
      findsOneWidget,
    );
    expect(find.text('Try again'), findsNothing);
    expect(find.text('Discard'), findsOneWidget);
  });

  testWidgets('a rate limit gives its own reason beside Try again', (
    tester,
  ) async {
    const reason = 'Your last meal is still being read.';
    await tester.pumpWidget(_wrap(retryable: true, rateLimitMessage: reason));
    await tester.pumpAndSettle();

    expect(find.text(reason), findsOneWidget);
    expect(find.text('Couldn’t analyze this meal.'), findsNothing);
    expect(find.text('Try again'), findsOneWidget);
  });

  testWidgets('a non-retryable failure offers no Try again', (tester) async {
    await tester.pumpWidget(_wrap(retryable: false));
    await tester.pumpAndSettle();

    expect(find.text('Reword your meal description.'), findsOneWidget);
    expect(find.text('Couldn’t analyze this meal.'), findsNothing);
    expect(find.text('Try again'), findsNothing);
  });

  testWidgets('Vietnamese copy for both failures', (tester) async {
    await tester.pumpWidget(_wrap(retryable: true, locale: const Locale('vi')));
    await tester.pumpAndSettle();
    expect(find.text('Chưa thể phân tích bữa ăn này.'), findsOneWidget);

    await tester.pumpWidget(
      _wrap(retryable: false, locale: const Locale('vi')),
    );
    await tester.pumpAndSettle();
    expect(find.text('Hãy mô tả lại bữa ăn.'), findsOneWidget);
  });
}
