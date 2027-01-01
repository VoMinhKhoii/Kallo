import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/calm_tokens.dart';
import '../../theme/kallo_theme.dart';
import '../header/app_header_status_dots.dart';
import '../../features/circle/data/local_blocks.dart';

class PillNavItem extends ConsumerWidget {
  const PillNavItem({
    super.key,
    required this.icon,
    required this.activeIcon,
    required this.label,
    required this.active,
    required this.onTap,
    this.showInviteBadge = false,
    this.axis = Axis.horizontal,
  });

  final IconData icon;

  final IconData activeIcon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  /// The Circle tab carries the pending-invite badge that used to live on
  /// the retired hamburger.
  final bool showInviteBadge;
  final Axis axis;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final hasInvites =
        showInviteBadge &&
        (ref.watch(visibleMealShareInvitesProvider).valueOrNull?.isNotEmpty ??
            false);
    final color = active ? kInk : kInkMuted;

    final target = Semantics(
      button: true,
      selected: active,
      label: label,
      excludeSemantics: true,
      onTap: onTap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () {
          HapticFeedback.selectionClick();
          onTap();
        },
        child: Center(
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(
                active ? activeIcon : icon,
                size: KalloIcons.primary,
                color: color,
              ),
              if (hasInvites)
                const Positioned(top: -2, right: -2, child: InviteBadge()),
            ],
          ),
        ),
      ),
    );
    return axis == Axis.horizontal
        ? target
        : SizedBox(width: 56, height: 48, child: target);
  }
}
