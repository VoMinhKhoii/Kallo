import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../features/dashboard/widgets/weight/weight_log_sheet.dart';
import '../../features/logging/logic/composer/quick_log_actions.dart';
import '../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../theme/calm_tokens.dart';
import '../../theme/kallo_colors.dart';
import '../../theme/kallo_gradients.dart';
import '../../theme/kallo_motion.dart';
import '../../theme/kallo_palette.dart';
import '../../theme/kallo_theme.dart';
import 'add_sheet.dart';
import 'bottom/bottom_rail.dart';
import 'nav_visibility.dart';

class PillNavAddButton extends ConsumerWidget {
  const PillNavAddButton({super.key, required this.axis});

  final Axis axis;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    void press(VoidCallback action) {
      HapticFeedback.lightImpact();
      ref.read(navVisibilityProvider.notifier).reveal();
      action();
    }

    if (axis == Axis.vertical) {
      return _button(context, () => press(() => showAddSheet(context, ref)));
    }
    return KalloMorphMenu(
      label: tr('app.addSheet.title'),
      edge: MorphMenuEdge.center,
      root: KalloMorphMenuPage(
        minWidth: 198,
        rows: [
          KalloMorphMenuRow(
            icon: LucideIcons.pencilLine300,
            label: tr('app.addSheet.logMeal'),
            onPick: () => showQuickLogSheet(context, ref),
          ),
          KalloMorphMenuRow(
            icon: LucideIcons.gauge300,
            label: tr('app.addSheet.logWeight'),
            onPick: () => showWeightLogSheet(context, ref),
          ),
        ],
      ),
      builder:
          (context, menu) =>
              _button(context, () => press(menu.toggle), menu: menu),
    );
  }

  Widget _button(
    BuildContext context,
    VoidCallback onTap, {
    KalloMorphMenuHandle? menu,
  }) {
    final vertical = axis == Axis.vertical;
    final size = vertical ? 44.0 : kNavAddSize;
    return Semantics(
      key: menu?.triggerKey,
      button: true,
      expanded: menu?.isOpen,
      label: tr('app.nav.add'),
      excludeSemantics: true,
      onTap: onTap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: SizedBox.square(
          dimension: vertical ? 56 : size,
          child: Center(
            child: Container(
              width: size,
              height: size,
              decoration: BoxDecoration(
                gradient: KalloGradients.brandSweep,
                shape: BoxShape.circle,
                boxShadow: [
                  if (vertical)
                    const BoxShadow(
                      color: Color(0x24141413),
                      blurRadius: 12,
                      offset: Offset(0, 4),
                    )
                  else ...[
                    BoxShadow(
                      color: KalloColors.surface,
                      spreadRadius: RailGeometry.inset,
                    ),
                    if (!KalloPalette.current.isDark)
                      const BoxShadow(
                        color: Color(0x1A141413),
                        blurRadius: 5,
                        offset: Offset(0, 2),
                      ),
                  ],
                ],
              ),
              child: AnimatedRotation(
                turns: menu?.isOpen == true ? .125 : 0,
                duration:
                    MediaQuery.disableAnimationsOf(context)
                        ? Duration.zero
                        : KalloMotion.quick,
                curve: Curves.easeOut,
                child: Icon(
                  LucideIcons.plus400,
                  size: vertical ? KalloIcons.primary : 30,
                  color: KalloColors.onBrand,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
