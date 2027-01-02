import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/health/health_channel.dart';
import '../../../services/health/health_models.dart';
import '../../../shared/logic/display_format.dart' show formatCount;
import '../../../shared/widgets/chrome/sub_page_header.dart';
import '../../../shared/widgets/list/grouped_list_card.dart';
import '../../../shared/widgets/list/list_row.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import '../../settings/logic/settings_spacing.dart';
import '../../settings/widgets/account/profile_switch_row.dart';
import '../data/health_providers.dart';

bool get _isIos => defaultTargetPlatform == TargetPlatform.iOS;

String healthStoreName() => _isIos ? 'Apple Health' : 'Health Connect';

class HealthScreen extends ConsumerWidget {
  const HealthScreen({super.key});

  static const _icons = {
    HealthKind.meals: LucideIcons.utensils300,
    HealthKind.weight: LucideIcons.gauge300,
    HealthKind.steps: LucideIcons.footprints300,
  };

  Future<bool> _save(
    BuildContext context,
    WidgetRef ref,
    HealthKind kind,
    bool enabled,
  ) async {
    final userId = ref.read(signedInUserIdProvider)!;
    final sync = ref.read(healthSyncProvider);
    if (!enabled) {
      await sync.turnOff(userId, kind);
    } else {
      final access = await ref.read(healthChannelProvider).requestAccess(kind);
      if (!access.allows(kind)) {
        if (context.mounted) {
          showTopToast(
            context,
            tr(
              _isIos
                  ? 'settings.health.noAccessIos'
                  : 'settings.health.noAccess',
            ),
            variant: TopToastVariant.error,
          );
        }
        return false;
      }
      await sync.turnOn(userId, kind);
    }
    if (context.mounted) ref.invalidate(healthStatusProvider);
    return enabled;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(healthStatusProvider).valueOrNull;
    final steps = status?.stepsToday;
    return Screen(
      bounded: true,
      bottom: false,
      child: ScrollSeparator(
        header: SubPageHeader(
          title: healthStoreName(),
          parentTitle: tr('settings.title'),
        ),
        child: ListView(
          padding: SettingsSpacing.rowList(context),
          children: [
            if (status != null) ...[
              GroupedListCard(
                children: [
                  for (final kind in HealthKind.values)
                    ProfileSwitchRow(
                      value: status.on.contains(kind),
                      icon: _icons[kind],
                      labelKey: 'settings.health.${kind.name}',
                      errorKey: 'settings.health.error',
                      save: (context, on) => _save(context, ref, kind, on),
                    ),
                  if (status.on.contains(HealthKind.steps))
                    ListRow(
                      leading: const SizedBox.shrink(),
                      label: tr('settings.health.stepsToday'),
                      value:
                          steps == null
                              ? tr('settings.health.noSteps')
                              : formatCount(steps, context.locale.languageCode),
                    ),
                  if (!_isIos)
                    ListRow(
                      leading: const SizedBox.shrink(),
                      label: tr('settings.health.manage'),
                      showChevron: true,
                      onTap: ref.read(healthChannelProvider).openSettings,
                    ),
                ],
              ),
              const SizedBox(height: SettingsSpacing.group),
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: KalloSpacing.sp4,
                ),
                child: Text(
                  [
                    tr('settings.health.note'),
                    if (_isIos) tr('settings.health.noteIos'),
                  ].join(' '),
                  style: dashMeta(),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
