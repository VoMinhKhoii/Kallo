import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_attempt.dart';
import 'package:kallo_mobile/features/logging/logic/relog/mentions.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/consent_kept_note.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../l10n_test_loader.dart';

const _note = 'Couldn’t confirm AI access. Your note is still here.';

Future<void> _pump(
  WidgetTester tester,
  MentionTextEditingController composer,
  VoidCallback onReview, {
  Locale locale = const Locale('en'),
}) async {
  final attempt = AnalysisAttempt(
    const StreamAnalyzeInput(
      message: 'phở bò',
      loggedDate: '2026-12-17',
      timezoneOffset: 0,
    ),
    const MentionSnapshot(text: 'phở bò', mentions: []),
  );
  await tester.pumpWidget(
    EasyLocalization(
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
                body: ConsentKeptNote(
                  attempt: attempt,
                  composer: composer,
                  onReview: onReview,
                ),
              ),
            ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('shows the red note and its Review action over the kept note', (
    tester,
  ) async {
    final composer = MentionTextEditingController(text: 'phở bò');
    addTearDown(composer.dispose);
    var reviews = 0;
    await _pump(tester, composer, () => reviews++);

    final note = tester.widget<Text>(find.text(_note));
    expect(note.style?.color, KalloColors.danger);
    final semantics = tester.ensureSemantics();
    expect(
      tester.getSemantics(find.text('Review AI consent')),
      matchesSemantics(
        label: 'Review AI consent',
        isButton: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
      ),
    );
    semantics.dispose();
    expect(
      tester.getTopLeft(find.text('Review AI consent')).dy,
      greaterThan(tester.getTopLeft(find.text(_note)).dy),
    );
    await tester.tap(find.text('Review AI consent'));
    expect(reviews, 1);

    composer.text = 'phở bò tái';
    await tester.pump();
    expect(find.text(_note), findsNothing, reason: 'scoped to the same draft');
  });

  testWidgets('reads in Vietnamese', (tester) async {
    final composer = MentionTextEditingController(text: 'phở bò');
    addTearDown(composer.dispose);
    await _pump(tester, composer, () {}, locale: const Locale('vi'));
    expect(
      find.text('Chưa thể xác nhận quyền dùng AI. Ghi chú của bạn vẫn ở đây.'),
      findsOneWidget,
    );
    expect(find.text('Xem lại quyền dùng AI'), findsOneWidget);
  });
}
