import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';

import '../../../l10n_test_loader.dart';
import 'harness.dart';

const _scan = '/api/v1/nutrition-label/scan';
const _consent = '/api/v1/profile/ai-consent';

Object? _refusing(String method, String path, Object? body) {
  if (path == _scan) throw apiError('ai_consent_required', 403);
  if (path == _consent) {
    return <String, dynamic>{
      'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
    };
  }
  return <String, dynamic>{};
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  Future<ScanHarness> pickPhoto(
    WidgetTester tester, {
    bool consented = true,
  }) async {
    final h = ScanHarness(tester, consented: consented)
      ..api.handler = _refusing;
    await h.open();
    await h.tapText('Nutrition');
    await tester.tap(find.text('Library'));
    await tester.pumpAndSettle();
    return h;
  }

  testWidgets(
    'a repeated refusal keeps the photo with one ask and no third read',
    (tester) async {
      final h = await pickPhoto(tester);
      expect(find.byType(AiConsentDialog), findsOneWidget);
      await h.tapText('Allow');

      expect(find.byType(AiConsentDialog), findsNothing);
      expect(h.api.bodiesTo(_scan), hasLength(2));
      expect(h.api.bodiesTo(_consent), hasLength(1));
      expect(find.text('Couldn’t confirm AI access'), findsOneWidget);
      expect(find.text('Your photo is still here.'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
      expect(h.cameraIsLive, isFalse);

      await h.tapText('Try again');
      expect(find.byType(AiConsentDialog), findsOneWidget);
      expect(h.api.bodiesTo(_scan), hasLength(2));
      await h.tapText('Not now');
      expect(find.text('Your photo is still here.'), findsOneWidget);
      await h.tapText('Retake photo');
      expect(h.cameraIsLive, isTrue);
      expect(h.api.bodiesTo(_scan), hasLength(2));
    },
  );

  testWidgets('a refusal right after the upfront ask stops at once', (
    tester,
  ) async {
    final h = await pickPhoto(tester, consented: false);
    await h.tapText('Allow');

    expect(find.byType(AiConsentDialog), findsNothing);
    expect(h.api.bodiesTo(_scan), hasLength(1));
    expect(find.text('Your photo is still here.'), findsOneWidget);

    await h.tapText('Try again');
    expect(
      find.byType(AiConsentDialog),
      findsOneWidget,
      reason: 'a retry goes through consent',
    );
    await h.tapText('Not now');
    expect(h.api.bodiesTo(_scan), hasLength(1));
    expect(
      find.text('Your photo is still here.'),
      findsOneWidget,
      reason: 'Not now keeps the photo and the way back',
    );
  });
}
