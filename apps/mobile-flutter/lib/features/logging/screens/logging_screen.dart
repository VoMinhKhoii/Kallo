import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/feedback/skeleton.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import '../data/days/local_today.dart';
import '../data/logging_keys.dart';
import '../data/logging_models.dart';
import '../data/logging_providers.dart';
import '../logic/logging_spacing.dart';
import '../widgets/days/log_days_pane.dart';
import '../widgets/feed/feed_area.dart';
import '../widgets/feed/feed_panes.dart';
import '../widgets/timeline/hidden_while_keyboard_up.dart';
import '../widgets/timeline/partial_yesterday_prompt.dart';
import '../widgets/timeline/picker_dismiss_layer.dart';
import '../widgets/timeline/timeline_picker.dart';
import '../data/handoff_slots.dart';
import '../logic/log_window.dart';
import '../../../shell/window/two_pane_transition.dart';
import '../../../shell/window/window_layout.dart';
import '../widgets/feed/placeholder/logging_pane_skeleton.dart';

/// The logging tab. Owns the selected date + picker-expanded state so the date
/// strip (in the header) and the feed share one source of truth — mirrors the
/// RN `LoggingScreen` and the web `LoggingShell`'s `selectedDate`.
///
/// Ported 1:1 from web `components/logging/logging-shell.tsx`.
class LoggingScreen extends ConsumerStatefulWidget {
  const LoggingScreen({super.key});

  @override
  ConsumerState<LoggingScreen> createState() => _LoggingScreenState();
}

class _LoggingScreenState extends ConsumerState<LoggingScreen>
    with TwoPaneTransition {
  late String _selectedDate = todayDateString();

  /// Whether the date picker is showing its week strip.
  ///
  /// A ValueNotifier, not `setState` state: expanding the picker changes
  /// nothing about the feed, but a setState here rebuilt this whole screen —
  /// which hands [FeedArea] a fresh [LoggingProfile] and so re-runs its entire
  /// build (the view state's sort and filter, five action objects, two gauge
  /// painters, the composer, the list) on the very frame of the tap. That was
  /// the lag between touching the chip and anything moving.
  final ValueNotifier<bool> _pickerExpanded = ValueNotifier(false);

  @override
  void dispose() {
    _pickerExpanded.dispose();
    super.dispose();
  }

  /// Either way the picker starts closed. Two panes show the open strip in
  /// the far pane and no picker, and a picker left open would leave its
  /// outside-tap layer catching taps over the feed.
  @override
  void onTwoPaneChanged(bool wasTwoPane) => _pickerExpanded.value = false;

  @override
  Widget build(BuildContext context) {
    ref.listen(localTodayProvider, (previous, today) {
      if (_selectedDate == previous) setState(() => _selectedDate = today);
    });

    final session = ref.watch(currentSessionProvider);
    final userId = session?.user.id;

    if (userId == null) {
      return _centered(Text('common.notSignedIn'.tr(), style: dashMeta()));
    }

    final profileAsync = ref.watch(loggingProfileProvider);
    final mealDates =
        ref.watch(mealDatesProvider(userId)).valueOrNull ?? const <String>[];

    if (profileAsync.isLoading) {
      return WindowLayout.of(context).twoPane
          ? const LoggingPaneSkeleton()
          : const _LoggingSkeleton();
    }

    final profile = LoggingProfile.fromProfileRow(
      userId,
      profileAsync.valueOrNull,
    );
    final today = ref.watch(localTodayProvider);
    final yesterday = addDays(today, -1);
    final twoPane = WindowLayout.of(context).twoPane;

    // A meal composed on the dashboard means TODAY. This screen lives in an
    // indexedStack branch, so [_selectedDate] survives tab switches — page back
    // to last Tuesday, hop to the dashboard, log from the FAB, and without this
    // the feed would claim the text and analyze it against last Tuesday.
    //
    // A plain assignment, not setState: we are already inside the build this
    // provider triggered, and the new value is consumed a few lines down, so
    // FeedArea is constructed with today on this very frame — before it can
    // claim the parked meal.
    if (ref.watch(pendingMealProvider) != null && _selectedDate != today) {
      _selectedDate = today;
    }

    // Someone asked for a SPECIFIC day — taking a cheat share parks the day its
    // staged card lives on, which is the day the meal was eaten and usually not
    // today. Same plain-assignment reasoning as above: we are inside the build
    // this provider triggered, and the value is consumed a few lines down.
    final pendingDay = ref.watch(pendingLoggingDayProvider);
    if (pendingDay != null) {
      _selectedDate = pendingDay;
      // Claimed — clear it after this frame so a rebuild, a tab switch back or
      // a hot reload cannot drag the user off the day they paged to next.
      Future.microtask(
        () => ref.read(pendingLoggingDayProvider.notifier).state = null,
      );
    }

    final showPrompt =
        _selectedDate == today &&
        !ref.watch(yesterdayPromptDismissedProvider(yesterday));
    // Hidden while the keyboard is up, or it squeezes the composer's field
    // to nothing on a small screen.
    final prompt = HiddenWhileKeyboardUp(
      child: PartialYesterdayPrompt(
        userId: userId,
        yesterday: yesterday,
        calorieTarget: profile.calorieTarget,
        onOpenDay: (date) => setState(() => _selectedDate = date),
      ),
    );

    // The date chip MORPHS in place into the week strip (fixed height, so the
    // feed never shifts) — a buttery cross-dissolve, not a panel that opens
    // below. The scrim catches outside-taps to collapse back to the chip.
    //
    // [Screen] (not a bare ColoredBox + SafeArea) because it also carries the
    // tap-anywhere-to-unfocus gesture every other surface gets: the composer's
    // keyboard used to stay up forever, since nothing on this tab dropped focus
    // on a background tap. Interactive descendants — the feed's cards, the
    // composer, and the picker scrim below — win their own taps in the gesture
    // arena, so only genuinely empty surface dismisses.
    return Screen(
      bounded: true,
      glow: true,
      bottom: false,
      child: Column(
        children: [
          // Two panes title the day in the near pane and page through days
          // in the far one, so they have no header row here.
          if (!twoPane)
            Padding(
              // No bottom inset — the macro summary below owns the one
              // block gap, so the date strip never double-spaces it.
              padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
              child: ValueListenableBuilder<bool>(
                valueListenable: _pickerExpanded,
                builder:
                    (_, expanded, _) => DateMorph(
                      dates: mealDates,
                      today: today,
                      selectedDate: _selectedDate,
                      expanded: expanded,
                      // Changing the DAY does have to rebuild the feed.
                      onSelectDate:
                          (date) => setState(() => _selectedDate = date),
                      onExpand: () => _pickerExpanded.value = true,
                      onCollapse: () => _pickerExpanded.value = false,
                    ),
              ),
            ),
          // A once-daily nudge when *yesterday* was under-logged — only while
          // viewing today, and only until dismissed this session.
          if (!twoPane && showPrompt) prompt,
          Expanded(
            // The outside-tap scrim reads the same notifier, so opening and
            // closing the picker never touches the feed beneath it.
            child: PickerDismissLayer(
              expanded: _pickerExpanded,
              onDismiss: () => _pickerExpanded.value = false,
              child: FeedArea(
                profile: profile,
                date: _selectedDate,
                panes:
                    twoPane
                        ? FeedPaneParts(
                          nudge: showPrompt ? prompt : null,
                          far: LogDaysPane(
                            userId: userId,
                            today: today,
                            selectedDate: _selectedDate,
                            calorieTarget: profile.calorieTarget,
                            onSelectDate:
                                (date) => setState(() => _selectedDate = date),
                            // The capsule beside the page is the way out.
                            onBack:
                                logBesideCapsule(context)
                                    ? null
                                    : () => Navigator.of(context).maybePop(),
                          ),
                        )
                        : null,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _centered(Widget child) {
    return ColoredBox(
      color: KalloColors.surface,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(KalloSpacing.sp6),
          child: Center(child: child),
        ),
      ),
    );
  }
}

/// Profile-load skeleton mirroring the logging tab: a date-chip header, then a
/// stack of feed-ish meal blocks.
class _LoggingSkeleton extends StatelessWidget {
  const _LoggingSkeleton();

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('common.loading'),
      child: ColoredBox(
        color: KalloColors.surface,
        child: SafeArea(
          bottom: false,
          child: SkeletonPulse(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Padding(
                  padding: EdgeInsets.fromLTRB(
                    KalloSpacing.sp3,
                    LoggingSpacing.block,
                    KalloSpacing.sp3,
                    LoggingSpacing.block,
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      SkeletonBar(width: 132, height: 20, radius: 10),
                      SkeletonBar(width: 40, height: 20, radius: 10),
                    ],
                  ),
                ),
                for (var i = 0; i < 3; i++)
                  const Padding(
                    padding: EdgeInsets.fromLTRB(
                      KalloSpacing.sp3,
                      0,
                      KalloSpacing.sp3,
                      LoggingSpacing.block,
                    ),
                    child: SkeletonBar(height: 96, radius: 16),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
