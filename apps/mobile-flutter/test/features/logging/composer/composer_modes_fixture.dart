import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/logic/composer/composer_modes.dart';
import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/models/logging/cheat.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

import '../../../l10n_test_loader.dart';

void _unused() {}
void _unusedLevel(CheatIntensity _) {}

ComposerModes testModes({
  MealLogMode mode = MealLogMode.normal,
  CheatIntensity intensity = CheatIntensity.medium,
  Set<MealLogMode> locked = const {},
  VoidCallback onInstant = _unused,
  ValueChanged<CheatIntensity> onCheat = _unusedLevel,
  VoidCallback onManual = _unused,
  VoidCallback? onScan = _unused,
  VoidCallback? onVoice,
  VoidCallback? onLockedVoice,
}) => ComposerModes(
  mode: mode,
  intensity: intensity,
  locked: locked,
  onInstant: onInstant,
  onCheat: onCheat,
  onManual: onManual,
  onScan: onScan,
  onVoice: onVoice,
  onLockedVoice: onLockedVoice,
);

Future<void> initComposerTests() async {
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/shared_preferences'),
        (call) async => call.method == 'getAll' ? <String, Object>{} : null,
      );
  await EasyLocalization.ensureInitialized();
}

Widget composerApp(
  Widget child, {
  String locale = 'en',
  double textScale = 1,
  bool reduceMotion = false,
}) => EasyLocalization(
  supportedLocales: const [Locale('en'), Locale('vi')],
  startLocale: Locale(locale),
  path: 'assets/l10n',
  fallbackLocale: const Locale('en'),
  assetLoader: const FsL10nLoader(),
  child: Builder(
    builder:
        (context) => MaterialApp(
          theme: KalloTheme.build(),
          localizationsDelegates: context.localizationDelegates,
          supportedLocales: context.supportedLocales,
          locale: context.locale,
          builder:
              (context, child) => MediaQuery(
                data: MediaQuery.of(context).copyWith(
                  textScaler: TextScaler.linear(textScale),
                  disableAnimations: reduceMotion,
                ),
                child: child!,
              ),
          home: Material(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(12, 0, 12, 34),
              child: Align(alignment: Alignment.bottomCenter, child: child),
            ),
          ),
        ),
  ),
);

Finder get plusButton =>
    find.bySemanticsLabel('logging.modeSelector.title'.tr()).first;
