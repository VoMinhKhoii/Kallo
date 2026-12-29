import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/feedback/kallo_surface_state.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';

/// Retryable error state for the Circle read surfaces (wall, circle list,
/// invite preview). A failed fetch must not masquerade as an empty state — a
/// user with a circle should see "try again", not "your circle is quiet".
///
/// The shared surface anatomy: the capybara stuck in a jar, the reason, and
/// one retry. There is no red here — a retry is not a destruction, so the
/// affordance is the black `cta` every surface state gives its one action,
/// the one sanctioned use of that tier outside auth and the paywall.
class CircleErrorCard extends StatelessWidget {
  const CircleErrorCard({
    required this.onRetry,
    this.isRetrying = false,
    this.compact = false,
    this.fitPage = false,
    this.title,
    this.minHeight,
    super.key,
  });

  final VoidCallback onRetry;
  final bool isRetrying;

  /// What failed to load, when it is not the circle itself ("Couldn't load
  /// your groups"). Defaults to "Couldn't load your circle".
  final String? title;

  /// The block to centre in — a whole tab, for the "Edit circle" page.
  final double? minHeight;

  /// In-card sizing, for the sheets and lists that host this inside a section
  /// rather than handing it the surface.
  final bool compact;

  final bool fitPage;

  static const double _fullSizeRoom = 540;

  static bool _isShort(BuildContext context) =>
      MediaQuery.sizeOf(context).height - MediaQuery.paddingOf(context).bottom <
      MediaQuery.textScalerOf(context).scale(_fullSizeRoom);

  @override
  Widget build(BuildContext context) {
    return KalloSurfaceState(
      area: SurfaceArea.circle,
      kind: SurfaceKind.error,
      compact: compact || (fitPage && _isShort(context)),
      minHeight: minHeight,
      title: title ?? tr('groups.error.title'),
      subtitle: tr('groups.error.body'),
      action: KalloButton(
        variant: KalloButtonVariant.cta,
        title: tr('groups.error.retry'),
        loading: isRetrying,
        onPressed: onRetry,
      ),
    );
  }
}
