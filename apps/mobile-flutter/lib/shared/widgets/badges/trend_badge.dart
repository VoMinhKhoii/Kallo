import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';

enum TrendTone { good, bad, neutral }

enum TrendDirection { up, down, flat }

class TrendBadge extends StatelessWidget {
  const TrendBadge({
    super.key,
    required this.direction,
    required this.tone,
    required this.amount,
    required this.label,
  });

  final TrendDirection direction;
  final TrendTone tone;
  final String amount;
  final String label;

  @override
  Widget build(BuildContext context) {
    final color = switch (tone) {
      TrendTone.good => KalloColors.trendGood,
      TrendTone.bad => KalloColors.trendBad,
      TrendTone.neutral => kInkMuted,
    };
    return Semantics(
      label: label,
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            switch (direction) {
              TrendDirection.up => LucideIcons.trendingUp500,
              TrendDirection.down => LucideIcons.trendingDown500,
              TrendDirection.flat => LucideIcons.moveRight500,
            },
            size: MediaQuery.textScalerOf(context).scale(20),
            color: color,
          ),
          const SizedBox(width: 6),
          Text(amount, maxLines: 1, style: dashBody(color: color)),
        ],
      ),
    );
  }
}
