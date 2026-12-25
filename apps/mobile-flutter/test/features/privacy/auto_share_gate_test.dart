import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/logic/auto_share_gate.dart';
import 'package:kallo_mobile/features/privacy/widgets/auto_share_dialog.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_confirm_actions.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../l10n_test_loader.dart';

class _SharingServer extends ApiClient {
  _SharingServer(this.profile);

  Map<String, dynamic> profile;
  int failures = 0;
  int profileReads = 0;
  bool profileOffline = false;
  bool loseReply = false;
  Completer<void>? gate;
  final List<Object?> puts = [];

  Future<ProfileRow> read() async {
    profileReads++;
    if (profileOffline) throw Exception('offline');
    return ProfileRow(Map.of(profile));
  }

  @override
  Future<T> get<T>(String path) async {
    if (profileOffline) throw Exception('offline');
    return Map<String, dynamic>.of(profile) as T;
  }

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    puts.add(body);
    await gate?.future;
    if (failures > 0) {
      failures--;
      throw Exception('offline');
    }
    final enabled = (body! as Map)['autoShareToCircle'] as bool;
    profile = {
      ...profile,
      'autoShareToCircle': enabled,
      'shouldAskAutoShare': false,
    };
    if (loseReply) throw Exception('lost reply');
    return <String, dynamic>{'autoShareToCircle': enabled} as T;
  }
}

Finder _spinnerIn(String label) => find.descendant(
  of: find.ancestor(
    of: find.text(label),
    matching: find.byType(KalloAlertAction),
  ),
  matching: find.byType(CupertinoActivityIndicator),
);

Future<List<bool>> _pumpSave(WidgetTester tester, _SharingServer api) async {
  final saves = <bool>[];
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => null),
        profileProvider.overrideWith((ref) => api.read()),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: const Locale('en'),
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                theme: kalloAppTheme(),
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: Consumer(
                    builder: (context, ref, _) {
                      ref.watch(profileProvider);
                      return TextButton(
                        onPressed: () async {
                          saves.add(await ensureAutoShareChoice(context, ref));
                        },
                        child: const Text('save meal'),
                      );
                    },
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return saves;
}

Map<String, dynamic> _firstMealProfile() => {
  'onboardingStep': 6,
  'autoShareToCircle': false,
  'shouldAskAutoShare': true,
};

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('an older server without the flag never asks', (tester) async {
    final api = _SharingServer({'onboardingStep': 6});
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();

    expect(saves, [true]);
    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.puts, isEmpty);
  });

  testWidgets('a profile with meals or a prior choice is not asked', (
    tester,
  ) async {
    final api = _SharingServer({
      'onboardingStep': 6,
      'autoShareToCircle': true,
      'shouldAskAutoShare': false,
    });
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();

    expect(saves, [true]);
    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.puts, isEmpty);
  });

  testWidgets('asks before the first save, stores Enable, never asks again', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(find.text('Auto-share meals with your circle?'), findsOneWidget);
    expect(saves, isEmpty);

    await tester.tap(find.text('Enable auto-sharing'));
    await tester.pumpAndSettle();
    expect(api.puts, [
      {'autoShareToCircle': true},
    ]);
    expect(saves, [true]);
    expect(find.byType(AutoShareDialog), findsNothing);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(saves, [true, true]);
    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.puts, hasLength(1));
  });

  testWidgets('Keep meals private is stored and the save goes on', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keep meals private'));
    await tester.pumpAndSettle();

    expect(api.puts, [
      {'autoShareToCircle': false},
    ]);
    expect(saves, [true]);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.puts, hasLength(1));
  });

  testWidgets('a tap outside keeps meals private', (tester) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(195, 30));
    await tester.pumpAndSettle();

    expect(api.puts, [
      {'autoShareToCircle': false},
    ]);
    expect(saves, [true]);
    expect(find.byType(AutoShareDialog), findsNothing);
  });

  for (final (chosen, other, enabled) in const [
    ('Enable auto-sharing', 'Keep meals private', true),
    ('Keep meals private', 'Enable auto-sharing', false),
  ]) {
    testWidgets('only "$chosen" spins while it saves, and it saves once', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final api = _SharingServer(_firstMealProfile())..gate = Completer<void>();
      final saves = await _pumpSave(tester, api);

      await tester.tap(find.text('save meal'));
      await tester.pumpAndSettle();
      await tester.tap(find.text(chosen));
      await tester.pump();

      expect(_spinnerIn(chosen), findsOneWidget);
      expect(_spinnerIn(other), findsNothing);
      for (final label in [chosen, other]) {
        expect(
          tester.getSemantics(find.bySemanticsLabel(label)),
          isSemantics(
            label: label,
            value: label == chosen ? 'Loading…' : '',
            isLiveRegion: label == chosen,
            isButton: true,
            hasEnabledState: true,
            isEnabled: false,
          ),
        );
      }
      semantics.dispose();

      await tester.tap(find.text(chosen), warnIfMissed: false);
      await tester.tap(find.text(other), warnIfMissed: false);
      await tester.tapAt(const Offset(195, 30));
      await tester.pump();
      expect(_spinnerIn(chosen), findsOneWidget);
      expect(_spinnerIn(other), findsNothing);
      expect(saves, isEmpty);

      api.gate!.complete();
      await tester.pumpAndSettle();
      expect(api.puts, [
        {'autoShareToCircle': enabled},
      ]);
      expect(saves, [true]);
    });
  }

  testWidgets('a failed write keeps the dialog up for a retry', (tester) async {
    final api = _SharingServer(_firstMealProfile())..failures = 1;
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Enable auto-sharing'));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(find.text("Couldn't update sharing"), findsOneWidget);
    expect(find.byType(TopToastPill), findsNothing);
    expect(saves, isEmpty);

    await tester.tap(find.text('Keep meals private'));
    await tester.pumpAndSettle();
    expect(api.puts.last, {'autoShareToCircle': false});
    expect(saves, [true]);
  });

  testWidgets('a lost reply continues the save once the choice is on record', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile())..loseReply = true;
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Enable auto-sharing'));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.puts, hasLength(1));
    expect(saves, [true]);
  });

  testWidgets('leaving after a failed write cancels the save, shares nothing', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile())..failures = 2;
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keep meals private'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);

    await tester.tapAt(const Offset(195, 30));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsNothing);
    expect(saves, [false]);
    expect(api.profile['autoShareToCircle'], isFalse);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);
  });

  testWidgets('a double tap asks once and saves once', (tester) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);

    final save = tester.widget<TextButton>(find.byType(TextButton)).onPressed!;
    save();
    save();
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(saves, [false]);

    await tester.tap(find.text('Enable auto-sharing'));
    await tester.pumpAndSettle();
    expect(saves, [false, true]);
    expect(api.puts, hasLength(1));
  });

  testWidgets('a choice made on another device is read before asking', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);
    api.profile = {
      ...api.profile,
      'autoShareToCircle': true,
      'shouldAskAutoShare': false,
    };

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsNothing);
    expect(saves, [true]);
    expect(api.puts, isEmpty);
  });

  testWidgets('a failed initial read is retried before saving', (tester) async {
    final api = _SharingServer(_firstMealProfile())..profileOffline = true;
    final saves = await _pumpSave(tester, api);
    api.profileOffline = false;

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(saves, isEmpty);
  });

  testWidgets('an unresolved read stops the save until retry', (tester) async {
    final api = _SharingServer(_firstMealProfile())..profileOffline = true;
    final saves = await _pumpSave(tester, api);

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(saves, [false]);
    expect(api.puts, isEmpty);
    expect(find.text("Couldn't update sharing"), findsOneWidget);

    api.profileOffline = false;
    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);
    await tester.tap(find.text('Keep meals private'));
    await tester.pumpAndSettle();
    expect(saves, [false, true]);
  });

  testWidgets('a failed re-read still asks from the cached profile', (
    tester,
  ) async {
    final api = _SharingServer(_firstMealProfile());
    final saves = await _pumpSave(tester, api);
    api.profileOffline = true;

    await tester.tap(find.text('save meal'));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(saves, isEmpty);
  });
}
