import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'bottom/bottom_rail.dart';
import 'bottom/filled_tabs.dart';
import 'nav_actions.dart';
import 'over_shell/log_page.dart';
import 'pill_nav_add_button.dart';
import 'pill_nav_item.dart';
import 'pill_nav_surface.dart';

class PillNavCapsule extends StatelessWidget {
  const PillNavCapsule({
    super.key,
    required this.navigationShell,
    required this.axis,
  });

  final StatefulNavigationShell navigationShell;
  final Axis axis;

  void _goBranch(int index) {
    navigationShell.goBranch(
      index,
      // Re-tapping the active tab pops that branch to its root (the standard
      // iOS behavior).
      initialLocation: index == navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
    valueListenable: logOverShell,
    builder: (context, logShown, _) => _capsule(context, logShown),
  );

  Widget _capsule(BuildContext context, bool logShown) {
    // Only the side capsule stands beside a Log page; the bottom pill is
    // covered by it, so it keeps its branch marked as it always has.
    final onLog = logShown && axis == Axis.vertical;
    // Branch indices after the shell reorder: dashboard, nutrition, circle.
    final current = onLog ? -1 : navigationShell.currentIndex;
    final targets = <Widget>[
      PillNavItem(
        axis: axis,
        icon: LucideIcons.house300,
        activeIcon: LucideIcons.house400,
        filled: FilledTabs.house,
        label: tr('app.nav.today'),
        active: current == 0,
        onTap: () => _goBranch(0),
      ),
      PillNavItem(
        axis: axis,
        icon: LucideIcons.pencilLine300,
        activeIcon: LucideIcons.pencilLine400,
        label: tr('app.nav.log'),
        active: onLog,
        onTap: () {
          // Already on Log: nothing to open.
          if (!onLog) goToLogging(context);
        },
      ),
      PillNavAddButton(axis: axis),
      PillNavItem(
        axis: axis,
        icon: LucideIcons.apple300,
        activeIcon: LucideIcons.apple400,
        filled: FilledTabs.apple,
        label: tr('app.nav.nutrition'),
        active: current == 1,
        onTap: () => _goBranch(1),
      ),
      PillNavItem(
        axis: axis,
        icon: LucideIcons.users300,
        activeIcon: LucideIcons.users400,
        filled: FilledTabs.users,
        label: tr('app.nav.circle'),
        active: current == 2,
        onTap: () => _goBranch(2),
        showInviteBadge: true,
      ),
    ];
    return PillNavSurface(
      axis: axis,
      child:
          axis == Axis.vertical
              ? Column(mainAxisSize: MainAxisSize.min, children: targets)
              : BottomRail(
                selected: targets.indexWhere(
                  (target) => target is PillNavItem && target.active,
                ),
                children: targets,
              ),
    );
  }
}
