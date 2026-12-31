import 'dart:ui' show ImageFilter;

import 'package:flutter/widgets.dart';

import '../../theme/calm_tokens.dart';
import '../../theme/kallo_colors.dart';
import '../../theme/kallo_palette.dart';
import 'bottom/bottom_rail.dart';

/// Where the capsule stands while it is in a control column.
///
/// A page painted above the shell beside the column (a Circle thread next to
/// its feed) follows this to redraw the part of the capsule's shadow it
/// covers.
final navColumnCapsuleLink = LayerLink();

/// The standing capsule's corner radius.
const double kNavColumnRadius = 28;

class PillNavSurface extends StatelessWidget {
  const PillNavSurface({
    super.key,
    required this.child,
    this.axis = Axis.horizontal,
  });

  final Widget child;
  final Axis axis;

  static const _darkEdge = Color(0x0FFFFFFF); // white @ 6%
  static const _auroraEdge = Color(0x12FFFFFF); // white @ 7%

  @override
  Widget build(BuildContext context) {
    if (axis == Axis.horizontal) {
      return SizedBox(
        height: RailGeometry.extent,
        width: double.infinity,
        child: child,
      );
    }
    final radius = BorderRadius.circular(kNavColumnRadius);
    final palette = KalloPalette.currentId;
    final edge = switch (palette) {
      KalloPaletteId.light => null,
      KalloPaletteId.dark => Border.all(color: _darkEdge),
      KalloPaletteId.aurora => Border.all(color: _auroraEdge),
    };
    final capsule = Container(
      width: 56,
      padding: const EdgeInsets.symmetric(vertical: 12),
      decoration: BoxDecoration(
        color: switch (palette) {
          KalloPaletteId.light => kCardSurface,
          KalloPaletteId.dark => KalloColors.sheet,
          KalloPaletteId.aurora => KalloColors.sheet.withAlpha(0xD1), // 82%
        },
        borderRadius: radius,
        boxShadow: kNavShadows,
      ),
      // Paint the side rim without charging its width to the 56pt targets.
      foregroundDecoration: BoxDecoration(borderRadius: radius, border: edge),
      child: child,
    );
    final surface =
        palette != KalloPaletteId.aurora
            ? capsule
            : ClipRRect(
              borderRadius: radius,
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
                child: capsule,
              ),
            );
    return CompositedTransformTarget(
      link: navColumnCapsuleLink,
      child: surface,
    );
  }
}
