import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/settings/logic/language_picker.dart';
import 'package:kallo_mobile/features/onboarding/data/onboarding_draft.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_draft_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/onboarding/widgets/backdrop/backdrop_slice.dart';
import 'package:kallo_mobile/features/onboarding/widgets/backdrop/step_backdrop.dart';
import 'package:kallo_mobile/features/onboarding/widgets/onboarding_step_content.dart';
import 'package:kallo_mobile/features/onboarding/widgets/onboarding_step_header.dart';
import 'package:kallo_mobile/features/onboarding/widgets/onboarding_wizard.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/widgets/form/option_row.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_primitives.dart';
import 'package:kallo_mobile/theme/calm_tokens.dart';

import 'onboarding_test_support.dart';

/// A profile with every body metric filled, so screens 4 and 6 have a step-2
/// payload to post.
const _profile = ProfileRow({
  'onboardingStep': 0,
  'biologicalSex': 'male',
  'weightKg': 70,
  'heightCm': 175,
  'age': 30,
  'activityLevel': 'light',
  'goal': 'cutting',
  'aggression': '0.5',
  'carbSplit': 'moderate_carb',
  'countryOfOrigin': 'Vietnam',
  'countryOfResidence': 'Vietnam',
  'preferredLocale': 'en',
});

/// [sessions] opts the host into the REAL auth wiring: the session arrives on
/// a stream the test drives, the profile answers `null` until it has, and the
/// resume screen is computed rather than handed over.
Widget _app(
  FakeOnboardingSink sink, {
  int resumeScreen = 1,
  ProfileRow? profile,
  Stream<Session?>? sessions,
  int profileFailures = 0,
  VoidCallback? onComplete,
  VoidCallback? onClose,
  EdgeInsets insets = EdgeInsets.zero,
  int languageSaves = 0,
}) {
  // Counted across invalidations, so a test can fail the first signed-in fetch
  // and let the retry succeed.
  var failuresLeft = profileFailures;
  return ProviderScope(
    overrides: [
      onboardingSinkProvider.overrideWithValue(sink),
      if (languageSaves > 0)
        languageSavesProvider.overrideWith((ref) => languageSaves),
      if (sessions == null)
        onboardingResumeScreenProvider.overrideWithValue(resumeScreen),
      if (sessions != null) sessionProvider.overrideWith((ref) => sessions),
      profileProvider.overrideWith((ref) async {
        if (sessions == null) return profile;
        if (ref.watch(currentSessionProvider) == null) return null;
        if (failuresLeft > 0) {
          failuresLeft--;
          throw StateError('profile unreachable');
        }
        return profile;
      }),
      // Keeps the draft notifier off the secure-storage platform channel.
      onboardingDraftStoreProvider.overrideWithValue(
        OnboardingDraftStore(storage: InMemoryKeyValueStore()),
      ),
    ],
    child: localizedHome(
      Builder(
        builder:
            (inner) => MediaQuery(
              // The bun breathes on an endless Ticker (`pumpAndSettle` would hang);
              // reduced motion also drops the typewriter.
              data: MediaQuery.of(inner).copyWith(
                disableAnimations: true,
                padding: insets,
                viewPadding: insets,
              ),
              // No SafeArea, exactly like `OnboardingScreen`: the wizard is a
              // full-bleed page that insets its own chrome.
              child: Scaffold(
                backgroundColor: kPage,
                body: OnboardingWizard(
                  onComplete: onComplete ?? () {},
                  onClose: onClose,
                ),
              ),
            ),
      ),
    ),
  );
}

/// Pumps a fixed number of frames — never `pumpAndSettle`, which the mascot's
/// ticker would hang forever.
Future<void> _frames(WidgetTester tester) async {
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
}

Future<void> _boot(WidgetTester tester, Widget app) async {
  tester.view.physicalSize = const Size(390, 900);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(app);
  await _frames(tester);
}

Future<void> _tap(WidgetTester tester, String label) async {
  await tester.tap(find.text(label));
  await _frames(tester);
}

/// Continue through screens 1–5, then Save my plan on 6.
Future<void> _walkToEnd(WidgetTester tester) async {
  for (var i = 0; i < 5; i++) {
    await _tap(tester, 'Continue');
  }
  await _tap(tester, 'Save my plan');
}

/// Whether the [OptionRow] carrying [label] is the chosen one.
bool _selected(WidgetTester tester, String label) =>
    tester
        .widgetList<OptionRow>(find.byType(OptionRow))
        .firstWhere((row) => row.label == label)
        .selected;

bool _ctaDisabled(WidgetTester tester) =>
    tester.widget<KalloButton>(find.byType(KalloButton)).disabled;

bool _ctaLoading(WidgetTester tester) =>
    tester.widget<KalloButton>(find.byType(KalloButton)).loading;

OnboardingStepHeader _header(WidgetTester tester) =>
    tester.widget<OnboardingStepHeader>(find.byType(OnboardingStepHeader));

class _HeldSink extends FakeOnboardingSink {
  final _gate = Completer<void>();
  int calls = 0;

  void release() => _gate.complete();

  @override
  Future<void> record({
    required int screen,
    OnboardingStepPayload? payload,
  }) async {
    calls++;
    await _gate.future;
    return super.record(screen: screen, payload: payload);
  }
}

/// A back flick on the sliding content region — the same move as the chevron.
Future<void> _swipeBack(WidgetTester tester) async {
  await tester.timedDragFrom(
    tester.getCenter(find.byType(OnboardingStepContent)),
    const Offset(200, 0),
    const Duration(milliseconds: 120),
  );
  await _frames(tester);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(initOnboardingTest);

  testWidgets('walks six screens, posting the three server steps at the four '
      'screens that own them with the payloads they own', (tester) async {
    final sink = FakeOnboardingSink();
    var completed = 0;
    await _boot(
      tester,
      _app(sink, profile: _profile, onComplete: () => completed++),
    );

    const titles = [
      'Choose your language',
      'Where do you cook?',
      'About you',
      'Your goal',
      'Your cooking habits',
      'Your daily target',
    ];
    final semantics = tester.ensureSemantics();
    for (var i = 0; i < titles.length; i++) {
      expect(find.text(titles[i]), findsOneWidget, reason: titles[i]);
      expect(find.bySemanticsLabel('Step ${i + 1} of 6'), findsOneWidget);
      await _tap(tester, i == titles.length - 1 ? 'Save my plan' : 'Continue');
    }

    // Screens 1 and 3 collect half a step each: progress only.
    expect(sink.reached, [1, 3]);
    // 2 → step 1, 4 → step 2, 5 → step 3, 6 → step 2 again.
    expect(sink.saves.map((s) => (s.step, s.screenReached)).toList(), [
      (1, 2),
      (2, 4),
      (3, 5),
      (2, 6),
    ]);
    expect(completed, 1);
    semantics.dispose();

    // …and each post carries the payload its server step expects.
    final step1 = sink.saves.firstWhere((s) => s.step == 1).data;
    expect(step1.keys.toSet(), {
      'countryOfOrigin',
      'countryOfResidence',
      'preferredLocale',
    });
    expect(step1['countryOfOrigin'], 'Vietnam');
    expect(step1['preferredLocale'], 'en');

    final step2 = sink.saves.firstWhere((s) => s.step == 2).data;
    expect(step2['biologicalSex'], 'male');
    expect(step2['weightKg'], 70.0);
    expect(step2['goal'], 'cutting');
    // The derived targets travel with it — the server stores what was shown.
    expect(step2['tdeeKcal'], isA<int>());
    expect(step2['calorieTarget'], (step2['tdeeKcal'] as int) - 550);

    final step3 = sink.saves.firstWhere((s) => s.step == 3).data;
    expect(step3, {
      'oilUsage': 'normal',
      'defaultRicePortion': 'medium',
      'defaultProteinPortion': 'medium',
      'brothConsumption': 'some',
    });
  });

  testWidgets('with no metrics the step-2 screens advance without posting', (
    tester,
  ) async {
    final sink = FakeOnboardingSink();
    await _boot(tester, _app(sink));
    await _walkToEnd(tester);

    expect(sink.saves.map((s) => s.step).toList(), [1, 3]);
    // The screens still happened, so the resume marker still moved.
    expect(sink.reached, [1, 3, 4, 6]);
    expect(find.text('Fill the basics to unlock targets.'), findsOneWidget);
  });

  testWidgets('the unlock card offers the way back to the screen that would '
      'fill it, and screen 6 stops offering it once it can', (tester) async {
    final sink = FakeOnboardingSink();
    await _boot(tester, _app(sink, resumeScreen: 6));

    expect(find.text('Fill the basics to unlock targets.'), findsOneWidget);
    await _tap(tester, 'Add my measurements');

    // Screen 3 is where all four missing inputs live.
    expect(find.text('About you'), findsOneWidget);
    await _tap(tester, 'Male');
    await _tap(tester, 'Continue'); // 3 → 4
    await _tap(tester, 'Continue'); // 4 → 5
    await _tap(tester, 'Continue'); // 5 → 6

    // The defaults screen 3 filled make the target computable, so the dead
    // end — and its way out — are gone.
    expect(find.text('Fill the basics to unlock targets.'), findsNothing);
    expect(find.text('Add my measurements'), findsNothing);
    expect(find.text('Save my plan'), findsOneWidget);
  });

  testWidgets('Continue on screen 1 waits for the language to be stored', (
    tester,
  ) async {
    // Signed in, the pick goes to the account first; leaving screen 1
    // before it lands would post the old language from screen 2.
    final sink = FakeOnboardingSink();
    await _boot(tester, _app(sink, profile: _profile, languageSaves: 1));

    expect(find.text('Choose your language'), findsOneWidget);
    expect(find.text('Continue'), findsOneWidget);
    expect(_ctaDisabled(tester), isTrue);
    expect(_ctaLoading(tester), isFalse);
  });

  testWidgets('a skip spins Skip alone and holds Back, Skip and Continue', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final sink = _HeldSink();
    await _boot(tester, _app(sink, resumeScreen: 3, profile: _profile));

    await _tap(tester, 'Skip');

    expect(find.text('About you'), findsOneWidget);
    expect(find.text('Skip'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(
      tester.getSemantics(find.bySemanticsLabel('Skip')),
      isSemantics(
        label: 'Skip',
        value: 'Loading…',
        isButton: true,
        hasEnabledState: true,
        isEnabled: false,
      ),
    );
    expect(_ctaLoading(tester), isFalse);
    expect(_ctaDisabled(tester), isTrue);
    expect(_header(tester).locked, isTrue);
    expect(_header(tester).onBack, isNotNull);

    await tester.tap(find.text('Skip'), warnIfMissed: false);
    await _frames(tester);
    expect(sink.calls, 1);

    sink.release();
    await _frames(tester);

    expect(find.text('Your goal'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsNothing);
    expect(_header(tester).locked, isFalse);
    expect(_ctaDisabled(tester), isFalse);
    semantics.dispose();
  });

  testWidgets('Continue spins alone, keeps Skip in place, and frees all three '
      'after a failed save', (tester) async {
    final semantics = tester.ensureSemantics();
    final sink = _HeldSink()..fail = true;
    await _boot(tester, _app(sink, resumeScreen: 2, profile: _profile));

    await _tap(tester, 'Continue');

    expect(_ctaLoading(tester), isTrue);
    expect(
      tester.getSemantics(find.bySemanticsLabel('Continue')),
      isSemantics(
        label: 'Continue',
        value: 'Loading…',
        isButton: true,
        hasEnabledState: true,
        isEnabled: false,
      ),
    );
    expect(find.text('Skip'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(_header(tester).locked, isTrue);
    expect(_header(tester).skipBusy, isFalse);

    sink.release();
    await _frames(tester);

    expect(find.text('Where do you cook?'), findsOneWidget);
    expect(find.text("Couldn't save this step"), findsOneWidget);
    expect(_ctaLoading(tester), isFalse);
    expect(_ctaDisabled(tester), isFalse);
    expect(_header(tester).locked, isFalse);
    expect(sink.calls, 1);
    semantics.dispose();
  });

  testWidgets('Skip on the countries keeps the language picked before them', (
    tester,
  ) async {
    final sink = FakeOnboardingSink();
    await _boot(tester, _app(sink, resumeScreen: 2, profile: _profile));

    expect(find.text('Where do you cook?'), findsOneWidget);
    await _tap(tester, 'Skip');

    expect(find.text('About you'), findsOneWidget);
    // Screen 1's language rides on screen 2's step; the app follows the
    // account's language, so skipping the countries must not drop it.
    expect(sink.saves.single.step, 1);
    expect(sink.saves.single.data, {'preferredLocale': 'en'});
    expect(sink.reached, isEmpty);

    // Any other screen's Skip still posts nothing.
    await _tap(tester, 'Skip');
    expect(sink.saves, hasLength(1));
    expect(sink.reached, [3]);
  });

  testWidgets('a failed save keeps the user on the screen and says so', (
    tester,
  ) async {
    final sink = FakeOnboardingSink()..fail = true;
    await _boot(tester, _app(sink, resumeScreen: 2, profile: _profile));

    await _tap(tester, 'Continue');

    expect(find.text('Where do you cook?'), findsOneWidget);
    expect(find.text("Couldn't save this step"), findsOneWidget);
    expect(_ctaDisabled(tester), isFalse);
  });

  testWidgets('resume opens on the screen the mapping names', (tester) async {
    await _boot(tester, _app(FakeOnboardingSink(), resumeScreen: 5));
    expect(find.text('Your cooking habits'), findsOneWidget);
    // Back walks the screens, not the server steps.
    await _tap(tester, 'Skip');
    expect(find.text('Your daily target'), findsOneWidget);
  });

  testWidgets('About you holds Continue on an out-of-range metric', (
    tester,
  ) async {
    final sink = FakeOnboardingSink();
    await _boot(tester, _app(sink, resumeScreen: 3, profile: _profile));
    expect(_ctaDisabled(tester), isFalse);

    // 5 kg is below the schema's floor: the step cannot be stored at all.
    await tester.enterText(find.byType(TextField).first, '5');
    await _frames(tester);
    expect(find.text('Weight must be at least 30 kg.'), findsOneWidget);
    expect(_ctaDisabled(tester), isTrue);

    // Cleared is NOT an error — the metrics are optional by design.
    await tester.enterText(find.byType(TextField).first, '');
    await _frames(tester);
    expect(find.text('Weight must be at least 30 kg.'), findsNothing);
    expect(_ctaDisabled(tester), isFalse);
  });

  testWidgets('every screen holds at 320pt with 1.3x text', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(textScaler: TextScaler.linear(1.3)),
        child: _app(FakeOnboardingSink(), profile: _profile),
      ),
    );
    await _frames(tester);

    // A RenderFlex overflow throws in a test, so walking the six screens IS
    // the assertion; the six titles prove the walk actually happened.
    for (var i = 0; i < 5; i++) {
      await _tap(tester, 'Continue');
    }
    expect(find.text('Your daily target'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('wears the wizard canvas, edge to edge behind the status bar', (
    tester,
  ) async {
    // The page drops its SafeArea and the scaffold insets its own chrome, so
    // the top sweep starts at y=0 instead of on a flat band under the status
    // bar — and the CTA band still ends on the physical bottom edge, which is
    // the only place its copy of the backdrop lines up with the page's.
    const insets = EdgeInsets.only(top: 62, bottom: 34);
    await _boot(
      tester,
      _app(FakeOnboardingSink(), profile: _profile, insets: insets),
    );

    // The whole page, insets included — NOT the wizard's own box, which an
    // outer SafeArea would have shrunk without the backdrop ever noticing.
    final screen = tester.getRect(find.byType(Scaffold));
    // Two layers: the page's own (first in the tree) and the band's copy.
    expect(tester.getRect(find.byType(StepBackdrop).first), screen);
    expect(tester.getRect(find.byType(BackdropSlice)).bottom, screen.bottom);

    // The chrome, though, is inset on both ends: the header clears the status
    // bar and the CTA holds itself above the home indicator.
    expect(
      tester.getRect(find.byType(OnboardingStepHeader)).top,
      greaterThanOrEqualTo(screen.top + insets.top),
    );
    expect(
      tester.getRect(find.byType(KalloButton)).bottom,
      lessThanOrEqualTo(screen.bottom - insets.bottom),
    );
  });

  testWidgets('waits for the SESSION, and for a PROFILE that loads, before '
      'seeding — so a signed-in user keeps the answers they saved', (
    tester,
  ) async {
    // profileProvider answers `AsyncData(null)` the instant it is asked while
    // signed out, and Supabase restores the session a beat later; seeding on
    // that answer gives a signed-in user the device's guesses.
    const saved = ProfileRow({
      'onboardingStep': 1,
      'countryOfOrigin': 'Japan',
      'countryOfResidence': 'Japan',
      'preferredLocale': 'vi',
    });
    final sessions = StreamController<Session?>();
    addTearDown(sessions.close);
    final sink = FakeOnboardingSink();

    await _boot(
      tester,
      // The first signed-in fetch FAILS — neither loading nor loaded, so a
      // `!isLoading` hold let it through and seeded from the device.
      _app(sink, profile: saved, sessions: sessions.stream, profileFailures: 1),
    );
    // Nothing is drawn yet: there is no answer to seed from.
    expect(find.text('Choose your language'), findsNothing);
    expect(find.text('About you'), findsNothing);

    sessions.add(testSession());
    await _frames(tester);

    // Still nothing — and the wizard says so, with the one move that helps.
    expect(find.text('Choose your language'), findsNothing);
    expect(find.text('About you'), findsNothing);
    expect(find.text('Couldn’t load your setup.'), findsOneWidget);
    expect(find.text("Couldn't save this step"), findsNothing);
    await tester.pump(const Duration(seconds: 3));
    expect(find.text('Couldn’t load your setup.'), findsOneWidget);
    await _tap(tester, 'Try again');

    // Server step 1 answered ⇒ the first screen of step 2.
    expect(find.text('About you'), findsOneWidget);
    expect(find.text('Couldn’t load your setup.'), findsNothing);

    await tester.tap(find.byIcon(LucideIcons.chevronLeft300));
    await _frames(tester);
    expect(find.text('Where do you cook?'), findsOneWidget);
    expect(
      find.descendant(
        of: find.ancestor(
          of: find.text('Japan'),
          matching: find.byType(ListRow),
        ),
        matching: find.byIcon(LucideIcons.check300),
      ),
      findsOneWidget,
      reason: 'the saved country is the pick, not the phone region',
    );

    await _tap(tester, 'Continue');
    expect(sink.saves.single.data, {
      'countryOfOrigin': 'Japan',
      'countryOfResidence': 'Japan',
      'preferredLocale': 'vi',
    });
  });

  testWidgets('a profile that will not load keeps Close beside Try again', (
    tester,
  ) async {
    final sessions = StreamController<Session?>();
    addTearDown(sessions.close);
    var closed = 0;
    await _boot(
      tester,
      _app(
        FakeOnboardingSink(),
        profile: _profile,
        sessions: sessions.stream,
        profileFailures: 2,
        onClose: () => closed++,
      ),
    );
    sessions.add(testSession());
    await _frames(tester);

    expect(find.text('Couldn’t load your setup.'), findsOneWidget);
    await _tap(tester, 'Try again');
    expect(find.text('Couldn’t load your setup.'), findsOneWidget);

    await _tap(tester, 'Close');
    expect(closed, 1);
  });

  testWidgets('walking back through the screens keeps every answer', (
    tester,
  ) async {
    // The scaffold is keyed by screen, so each one is rebuilt from scratch on
    // the way back; only the wizard's single answers object carries the state.
    tester.view.physicalSize = const Size(390, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    final sink = FakeOnboardingSink();
    await tester.pumpWidget(_app(sink, profile: _profile));
    await _frames(tester);

    await _tap(tester, 'Continue'); // 1 → 2
    await _tap(tester, 'Australia'); // a country that is not the seed's
    await _tap(tester, 'Continue'); // 2 → 3
    await tester.enterText(find.byType(TextField).first, '72');
    await _frames(tester);
    await _tap(tester, 'Continue'); // 3 → 4
    await _tap(tester, 'Bulking');
    await _tap(tester, 'Continue'); // 4 → 5
    await _tap(tester, 'Continue'); // 5 → 6
    expect(find.text('Your daily target'), findsOneWidget);
    await _tap(tester, 'Higher carb');

    Future<void> back() async {
      await tester.tap(find.byIcon(LucideIcons.chevronLeft300));
      await _frames(tester);
    }

    await back(); // 6 → 5
    expect(find.text('Your cooking habits'), findsOneWidget);
    await back(); // 5 → 4
    expect(_selected(tester, 'Bulking'), isTrue);
    await back(); // 4 → 3
    expect(find.text('72'), findsOneWidget, reason: 'the weight survived');
    await back(); // 3 → 2
    expect(_selected(tester, 'Australia'), isTrue);

    // And forward again: what finally posts is what was entered, not the seed.
    for (var i = 0; i < 4; i++) {
      await _tap(tester, 'Continue');
    }
    await _tap(tester, 'Save my plan');
    final step2 = sink.saves.lastWhere((s) => s.step == 2).data;
    expect(step2['weightKg'], 72.0);
    expect(step2['goal'], 'bulking');
    expect(step2['carbSplit'], 'higher_carb');
    expect(
      sink.saves.firstWhere((s) => s.step == 1).data['countryOfOrigin'],
      'Australia',
    );
  });

  testWidgets('screen 1 offers no Skip, and back there closes the wizard '
      'rather than popping a screen', (tester) async {
    var closed = 0;
    await _boot(tester, _app(FakeOnboardingSink(), onClose: () => closed++));

    expect(find.text('Choose your language'), findsOneWidget);
    expect(
      find.text('Skip'),
      findsNothing,
      reason: 'a language has to be chosen',
    );

    await tester.tap(
      find.byIcon(LucideIcons.chevronLeft300),
      warnIfMissed: false,
    );
    await _frames(tester);
    expect(closed, 1);
  });

  testWidgets('a right swipe on the content steps back and keeps the answers', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await _boot(tester, _app(FakeOnboardingSink(), profile: _profile));

    await _tap(tester, 'Continue'); // 1 → 2
    await _tap(tester, 'Australia');
    await _tap(tester, 'Continue'); // 2 → 3
    expect(find.text('About you'), findsOneWidget);

    await _swipeBack(tester);

    expect(find.text('Where do you cook?'), findsOneWidget);
    expect(_selected(tester, 'Australia'), isTrue);
  });

  testWidgets('a right swipe on screen 1 closes the wizard, like the chevron', (
    tester,
  ) async {
    var closed = 0;
    await _boot(tester, _app(FakeOnboardingSink(), onClose: () => closed++));

    await _swipeBack(tester);

    expect(closed, 1);
  });
}
