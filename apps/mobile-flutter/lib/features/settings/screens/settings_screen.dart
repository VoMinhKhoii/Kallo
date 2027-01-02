import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../services/billing/entitlements_provider.dart';
import '../../../shared/widgets/chrome/page_header.dart';
import '../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../shared/widgets/list/grouped_list_card.dart';
import '../../../shared/widgets/list/list_row.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../../shared/widgets/panes/list_pane.dart';
import '../../../shared/widgets/icons/lucide_bell.dart';
import '../../../shell/window/window_layout.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../../circle/data/circle_providers.dart';
import '../../circle/screens/circle_manage_screen.dart';
import '../../health/data/health_providers.dart';
import '../../health/screens/health_screen.dart';
import '../../onboarding/data/profile_row.dart';
import '../../onboarding/providers/onboarding_providers.dart'
    show onboardingResumeProvider, profileProvider;
import '../../onboarding/widgets/onboarding_dialog.dart';
import '../../onboarding/widgets/onboarding_nudge.dart';
import '../../privacy/data/auto_share_choice_providers.dart';
import '../../../services/health/health_channel.dart';
import '../../../services/health/health_models.dart';
import '../../../services/push/push_service.dart';
import '../data/linked_identities.dart';
import '../logic/profile_summaries.dart';
import '../logic/settings_spacing.dart';
import '../widgets/account/ai_consent_toggle.dart';
import '../widgets/account/voice_sample_row.dart';
import '../widgets/account/auto_share_row.dart';
import '../data/profile_preferences.dart';
import '../widgets/account/profile_switch_row.dart';
import '../widgets/account/sign_out_row.dart';
import '../widgets/account/subscription_section.dart';
import '../widgets/chrome/settings_navigator.dart';
import '../widgets/list/settings_group.dart';
import '../widgets/profile/settings_profile_header.dart';
import 'about_section.dart';
import 'account_section.dart';
import 'identity_section.dart';
import 'steps/about_you_page.dart';
import 'steps/cooking_page.dart';
import 'steps/goal_pace_page.dart';
import 'steps/region_page.dart';

/// Settings — a single scrollable root of grouped preference cards, each row
/// pushing ONE focused page. A nested [Navigator] owns the drill-in so the
/// `/settings` route stays one widget.
///
/// Every push here — the root's and each drill-in's — is a [MaterialPageRoute]:
/// the app's full-width back drag is installed through the theme, and a
/// `CupertinoPageRoute` opts its page out of it (`kallo-design/mobile.md`,
/// *Routes*). The drill-ins used to be Cupertino routes, which is why paging
/// through Settings slid and swiped differently from the rest of the app.
/// [SettingsNavigator] owns the nested stack and the pop arbitration that makes
/// one swipe pop exactly one level.
class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) =>
      const SettingsNavigator(root: _SettingsList());
}

/// Settings root: the person's card, the nutrition profile (one row per
/// onboarding step, each saying what it holds), preferences, account and
/// about, sign out, version.
///
/// The whole list is one uniform 12pt stack (label, card, label, card…) —
/// the CARD is the grouping device, so no section needs a wider gap.
class _SettingsList extends ConsumerStatefulWidget {
  const _SettingsList();

  @override
  ConsumerState<_SettingsList> createState() => _SettingsListState();
}

bool _failed(AsyncValue<Object?> read) =>
    read.hasError && read.valueOrNull == null;

class _SettingsListState extends ConsumerState<_SettingsList> {
  bool _retrying = false;
  bool _retryingAll = false;

  Future<void> _retry({required bool all}) async {
    if (_retrying) return;
    setState(() {
      _retrying = true;
      _retryingAll = all;
    });
    final userId = ref.read(entitlementsUserIdProvider);
    final reads = <Future<Object?>>[
      if (_failed(ref.read(profileProvider)))
        ref.refresh(profileProvider.future),
      if (_failed(ref.read(myCircleProfileProvider)))
        ref.refresh(myCircleProfileProvider.future),
      if (_failed(ref.read(circleFriendsProvider)))
        ref.refresh(circleFriendsProvider.future),
      if (all) ref.refresh(linkedIdentitiesProvider.future),
      if (all && _failed(ref.read(entitlementsProvider(userId))))
        ref.read(entitlementsProvider(userId).notifier).refresh(),
    ];
    await Future.wait([
      for (final read in reads) read.then((_) {}, onError: (_) {}),
    ]);
    if (!mounted) return;
    setState(() {
      _retrying = false;
      _retryingAll = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final profileState = ref.watch(profileProvider);
    final profile = profileState.valueOrNull;
    final permission = ref.watch(pushPermissionProvider).valueOrNull;
    final phoneAllowsReminders =
        permission == null || permission == PushPermission.granted;
    final health = ref.watch(healthAvailabilityProvider).valueOrNull;
    final showSubscription = ref.watch(subscriptionSectionVisibleProvider);
    final identityState = ref.watch(myCircleProfileProvider);
    final linkedIdentities = ref.watch(linkedIdentitiesProvider);
    final profileFailed = _failed(profileState);
    final identityFailed = _failed(identityState);
    final allFailed =
        _retryingAll ||
        (profileFailed &&
            identityFailed &&
            _failed(linkedIdentities) &&
            (!showSubscription ||
                _failed(
                  ref.watch(
                    entitlementsProvider(ref.watch(entitlementsUserIdProvider)),
                  ),
                )));

    final items = <Widget>[
      // Resume-onboarding nudge — the dashboard avatar's pulse-dot points at
      // it. For a profile that is still blank it is the fastest way through:
      // one linear flow, no back-and-forth between these rows.
      if (ref.watch(onboardingResumeProvider))
        OnboardingNudge(onResume: () => showOnboardingDialog(context, ref)),

      SettingsProfileHeader(
        onEditProfile: () => pushSettingsPage(context, const IdentityScreen()),
        onEditCircle:
            () => pushSettingsPage(
              context,
              CircleManageScreen(parentTitle: tr('settings.title')),
            ),
      ),

      if (_retrying || profileFailed || identityFailed)
        AdjacentRetry(
          message: tr('settings.identity.loadError'),
          busy: _retrying,
          onRetry: () => _retry(all: allFailed),
        ),

      _NutritionProfileGroup(
        profile: profile,
        known:
            profile != null ||
            (profileState.hasValue &&
                !profileState.isLoading &&
                !profileState.hasError),
      ),

      // ── Preferences ─────────────────────────────────────────────────────
      // The switches wait for the profile (web parity) — an enabled switch
      // with no profile row can only produce an error.
      if (profile != null)
        SettingsGroup(
          label: tr('settings.preferences'),
          children: [
            AutoShareRow(
              value:
                  ref.watch(autoShareChoiceProvider) ??
                  (profileState.hasError ? null : profile.autoShareToCircle),
            ),
            ProfileSwitchRow(
              value: profile.mealRemindersEnabled && phoneAllowsReminders,
              // Drawn, not the font glyph: the w300 font's bell fills solid.
              leading: LucideBell(size: KalloIcons.size, color: kInk),
              labelKey: 'settings.reminders.label',
              errorKey: 'settings.reminders.error',
              save: setMealReminders,
            ),
            const AiConsentToggle(),
            const VoiceSampleRow(),
            if (health == HealthAvailability.available ||
                health == HealthAvailability.needsInstall)
              ListRow(
                icon: LucideIcons.heartPulse300,
                selected: SettingsNavigator.selectedOf(context) == HealthScreen,
                label: healthStoreName(),
                showChevron: true,
                onTap:
                    health == HealthAvailability.available
                        ? () => pushSettingsPage(context, const HealthScreen())
                        : ref.read(healthChannelProvider).openSettings,
              ),
          ],
        ),

      if (showSubscription) SubscriptionSection(errorCovered: allFailed),

      AccountSection(errorCovered: allFailed),

      // ── About — legal and the feedback row ─────────────────────────────
      // It sits between the delete-account row and sign out, which is what
      // keeps the session action people reach for by habit from stacking
      // against the irreversible one.
      const AboutSection(),

      // ── Sign out — the last card on the screen ─────────────────────────
      const GroupedListCard(children: [SignOutRow()]),

      // The build's identity, quiet and unadorned under everything else.
      Center(
        child: Text(
          '${tr('settings.about.version')} $kAppVersion',
          style: dashMeta(),
        ),
      ),
    ];

    return Screen(
      bounded: true,
      glow: true,
      bottom: false,
      child: ListPane(
        emptyDetail: const SizedBox.shrink(),
        child: ScrollSeparator(
          header: Padding(
            // Beside a detail, level with the detail's large title: a
            // `PageHeader` in a detail pane sits 2pt lower than one outside.
            padding: EdgeInsets.only(
              top: WindowLayout.of(context).twoPane ? 2 : 0,
            ),
            child: PageHeader(
              title: tr('settings.title'),
              // The root's back leaves settings entirely, so it pops the
              // ROUTER, not the nested navigator.
              onBack: () => GoRouter.of(context).pop(),
            ),
          ),
          child: ListView.separated(
            padding: SettingsSpacing.rowList(context),
            itemCount: items.length,
            itemBuilder: (_, i) => items[i],
            separatorBuilder:
                (_, __) => const SizedBox(height: SettingsSpacing.group),
          ),
        ),
      ),
    );
  }
}

/// "Hồ sơ dinh dưỡng" — one row per onboarding step, in the order onboarding
/// asks them, each subline the answers its page holds (or what is missing).
///
/// Body metrics got their own row (2026-09-24): they used to live inside
/// "Mục tiêu & tốc độ", and nothing on the root said so — the most-edited
/// fields in the profile were the hardest to find.
class _NutritionProfileGroup extends StatelessWidget {
  const _NutritionProfileGroup({required this.profile, required this.known});

  final ProfileRow? profile;
  final bool known;

  @override
  Widget build(BuildContext context) {
    final locale = context.locale.languageCode;
    return SettingsGroup(
      label: tr('settings.groups.nutritionProfile'),
      children: [
        ListRow(
          icon: LucideIcons.user300,
          activeIcon: FilledIcons.user,
          selected: SettingsNavigator.selectedOf(context) == AboutYouPage,
          label: tr('settings.rows.aboutYou'),
          subline: known ? ProfileSummaries.aboutYou(profile, locale) : null,
          showChevron: true,
          onTap: () => pushSettingsPage(context, const AboutYouPage()),
        ),
        ListRow(
          icon: LucideIcons.target300,
          activeIcon: FilledIcons.target,
          selected: SettingsNavigator.selectedOf(context) == GoalPacePage,
          label: tr('settings.rows.goalPace'),
          subline: known ? ProfileSummaries.goal(profile, locale) : null,
          showChevron: true,
          onTap: () => pushSettingsPage(context, const GoalPacePage()),
        ),
        ListRow(
          icon: LucideIcons.utensilsCrossed300,
          activeIcon: FilledIcons.utensilsCrossed,
          selected: SettingsNavigator.selectedOf(context) == CookingPage,
          label: tr('settings.rows.cooking'),
          subline: known ? ProfileSummaries.cooking(profile) : null,
          showChevron: true,
          onTap: () => pushSettingsPage(context, const CookingPage()),
        ),
        ListRow(
          icon: LucideIcons.globe300,
          activeIcon: FilledIcons.globe,
          selected: SettingsNavigator.selectedOf(context) == RegionPage,
          label: tr('settings.rows.region'),
          subline: ProfileSummaries.region(profile, locale),
          showChevron: true,
          onTap: () => pushSettingsPage(context, const RegionPage()),
        ),
      ],
    );
  }
}
