import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/logging/cheat.dart';
import '../../../../services/analytics/analytics.dart';
import '../../../../services/analytics/analytics_events.dart';
import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../data/logging_providers.dart';
import '../meal_log_mode.dart';

class ComposerModes {
  const ComposerModes({
    required this.mode,
    required this.intensity,
    required this.onInstant,
    required this.onCheat,
    required this.onManual,
    this.onScan,
    this.onVoice,
    this.onLockedVoice,
    this.locked = const {},
  });

  final MealLogMode mode;
  final CheatIntensity intensity;
  final Set<MealLogMode> locked;
  final VoidCallback onInstant;
  final ValueChanged<CheatIntensity> onCheat;
  final VoidCallback onManual;
  final VoidCallback? onScan;
  final VoidCallback? onVoice;
  final VoidCallback? onLockedVoice;

  bool get cheatOn => mode == MealLogMode.cheat;

  String get spoken =>
      cheatOn
          ? '${mealModeLabel(mode)} ${cheatIntensityLabel(intensity)}'
          : mealModeLabel(mode);
}

ComposerModes watchComposerModes(
  WidgetRef ref, {
  required VoidCallback onManual,
  required VoidCallback onScan,
  VoidCallback? onVoice,
}) => ComposerModes(
  mode: ref.watch(mealLogModeProvider),
  intensity: ref.watch(cheatIntensityProvider),
  locked: {
    if (premiumGate(ref, PremiumFeature.aiAnalysis).locked) MealLogMode.normal,
    if (premiumGate(ref, PremiumFeature.cheatMeal).locked) MealLogMode.cheat,
  },
  onInstant:
      () => ref.read(mealLogModeProvider.notifier).state = MealLogMode.normal,
  onCheat: (intensity) {
    ref.read(cheatIntensityProvider.notifier).state = intensity;
    ref.read(mealLogModeProvider.notifier).state = MealLogMode.cheat;
  },
  onManual: onManual,
  onScan: isBarcodeLoggingSupported ? onScan : null,
  onVoice: onVoice,
  onLockedVoice:
      ref.watch(voicePaywallProvider) ? () => _trackLockedVoice(ref) : null,
);

void _trackLockedVoice(WidgetRef ref) {
  final analytics = ref.read(analyticsProvider);
  for (final properties in const [
    {'stage': 'opened'},
    {'stage': 'failed', 'reason': 'paid'},
  ]) {
    analytics.capture(AnalyticsEvents.voiceMeal, properties: properties);
  }
}
