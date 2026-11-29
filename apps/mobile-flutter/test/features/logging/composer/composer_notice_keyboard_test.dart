import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/handoff_slots.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/timeline/partial_yesterday_prompt.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/logic/display_format.dart'
    show todayDateString;

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../../onboarding/onboarding_test_support.dart' show testSession;

/// An under-logged-day note must never squeeze the composer's field shut.
///
/// Both notes are fixed-height: the yesterday prompt above the feed, and the
/// day note inside the composer card. The field is what gives when height runs
/// short, and with a keyboard up it always does: an Android user saw the line
/// they were typing cut to a sliver under the yesterday prompt. These pump the
/// real logging screen at the reporter's size and at iPhone sizes, raise the
/// keyboard, and hold the field to its resting height.
final _today = todayDateString();
final _yesterday = todayDateString(
  DateTime.now().subtract(const Duration(days: 1)),
);

/// Yesterday holds one light meal (436 of 2,423 kcal, the report's numbers);
/// today is empty.
class _FakeApi extends ApiClient {
  @override
  Future<T> get<T>(String path) async {
    if (path.startsWith('/api/v1/onboarding/profile')) {
      return <String, dynamic>{'calorieTarget': 2423} as T;
    }
    if (path.startsWith('/api/v1/meals/dates')) {
      return <dynamic>[_yesterday] as T;
    }
    return <String, dynamic>{
          'persistedMeals': [
            if (path.contains('date=$_yesterday'))
              {
                'id': 'm1',
                'rawInput': 'phở',
                'loggedAt': '${_yesterday}T08:00:00Z',
                'nutrition': {'caloriesKcal': 436},
              },
          ],
          'pendingConfirmations': <dynamic>[],
        }
        as T;
  }
}

/// A phone as the engine reports it.
class _Phone {
  const _Phone(
    this.name,
    this.size,
    this.top,
    this.bottom,
    this.keyboard, {
    this.textScale = 1,
  });
  final String name;
  final Size size;
  final double top;
  final double bottom;
  final double keyboard;
  final double textScale;
}

const _phones = [
  // The report, calibrated off its screenshot (the prompt's 120dp card is
  // 93px there): a 1080px Android at a larger display size, ~384×836dp, with
  // Gboard's number row and toolbar up (~356dp).
  _Phone('Android 384x836 (the report)', Size(384, 836), 32, 24, 356),
  _Phone('Android 412x915', Size(412, 915), 32, 24, 380),
  _Phone('iPhone 17 Pro', Size(402, 874), 62, 34, 336),
  _Phone(
    'iPhone 17 Pro, larger text',
    Size(402, 874),
    62,
    34,
    336,
    textScale: 1.3,
  ),
  _Phone('iPhone SE', Size(375, 667), 20, 0, 260),
];

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  /// The real logging screen, opened on [day].
  Widget app(String day) => ProviderScope(
    overrides: [
      apiClientProvider.overrideWithValue(_FakeApi()),
      currentSessionProvider.overrideWithValue(testSession()),
      pendingLoggingDayProvider.overrideWith((ref) => day),
    ],
    child: EasyLocalization(
      supportedLocales: const [Locale('vi')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('vi'),
      assetLoader: const FsL10nLoader(),
      child: Builder(
        builder:
            (context) => MaterialApp(
              localizationsDelegates: context.localizationDelegates,
              supportedLocales: context.supportedLocales,
              locale: context.locale,
              home: const LoggingScreen(),
            ),
      ),
    ),
  );

  /// Sets the insets the way the engine does: `padding` is `viewPadding`
  /// already eaten by `viewInsets`.
  void setPhone(WidgetTester tester, _Phone p, {required bool keyboard}) {
    tester.view.physicalSize = p.size;
    tester.view.devicePixelRatio = 1.0;
    tester.platformDispatcher.textScaleFactorTestValue = p.textScale;
    final inset = keyboard ? p.keyboard : 0.0;
    tester.view.viewInsets = FakeViewPadding(bottom: inset);
    tester.view.viewPadding = FakeViewPadding(top: p.top, bottom: p.bottom);
    tester.view.padding = FakeViewPadding(
      top: p.top,
      bottom: inset >= p.bottom ? 0 : p.bottom - inset,
    );
  }

  /// Opens [day] at rest, checks [note] shows, raises the keyboard, and returns
  /// the field's height before and after.
  Future<(double, double)> typeOn(
    WidgetTester tester,
    _Phone phone,
    String day,
    String note,
  ) async {
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    setPhone(tester, phone, keyboard: false);
    await tester.pumpWidget(app(day));
    await tester.pumpAndSettle();
    expect(find.text(note), findsOneWidget, reason: 'the note must show');
    final resting = tester.getSize(find.byType(TextField)).height;

    // The test keyboard arrives in one frame, the worst case: the field must
    // keep its line on that very frame, not only once things settle.
    setPhone(tester, phone, keyboard: true);
    await tester.pump();
    final firstFrame = tester.getSize(find.byType(TextField)).height;
    await tester.pumpAndSettle();
    final typing = tester.getSize(find.byType(TextField)).height;
    expect(
      firstFrame,
      greaterThanOrEqualTo(resting),
      reason: 'the first keyboard frame cut the field to $firstFrame',
    );

    // Unmount inside the test, so the screen's own timers end with it.
    await tester.pumpWidget(const SizedBox());
    return (resting, typing);
  }

  for (final phone in _phones) {
    testWidgets(
      '${phone.name}: the yesterday prompt leaves the field its line',
      (tester) async {
        final (resting, typing) = await typeOn(
          tester,
          phone,
          _today,
          'Hôm qua có vẻ ghi chưa đủ',
        );
        expect(
          typing,
          greaterThanOrEqualTo(resting),
          reason: 'the field shrank from $resting to $typing',
        );
      },
    );

    testWidgets(
      '${phone.name}: the in-card day note leaves the field its line',
      (tester) async {
        final (resting, typing) = await typeOn(
          tester,
          phone,
          _yesterday,
          'Ngày này có thể ghi chưa đủ',
        );
        expect(
          typing,
          greaterThanOrEqualTo(resting),
          reason: 'the field shrank from $resting to $typing',
        );
      },
    );
  }

  testWidgets('the prompt comes back when the keyboard drops', (tester) async {
    const phone = _Phone('Android', Size(384, 836), 32, 24, 356);
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    setPhone(tester, phone, keyboard: false);
    await tester.pumpWidget(app(_today));
    await tester.pumpAndSettle();

    setPhone(tester, phone, keyboard: true);
    await tester.pumpAndSettle();
    expect(find.byType(PartialYesterdayPrompt), findsNothing);

    setPhone(tester, phone, keyboard: false);
    await tester.pumpAndSettle();
    expect(find.text('Hôm qua có vẻ ghi chưa đủ'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
