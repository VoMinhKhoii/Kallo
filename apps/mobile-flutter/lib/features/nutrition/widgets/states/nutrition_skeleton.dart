import '../../../../shared/widgets/panes/pane_slot.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

/// The nutrition page's silhouette while the overview loads: the calorie card
/// with its chart, the macro rows, and one group of nutrient rows.
///
/// It mirrors the page it stands in for and nothing else. The old skeleton
/// still drew an editorial stack — a pull-quote, a background toggle, a
/// hairline-ruled header — from a layout the screen had already left behind, so
/// the load state promised a page that never arrived.
class NutritionSkeleton extends StatelessWidget {
  const NutritionSkeleton({super.key, this.slot = PaneSlot.single});
  final PaneSlot slot;

  static const double _gap = KalloSpacing.sp3;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('nutrition.loading'),
      child: SkeletonPulse(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (slot != PaneSlot.near) ...[
              const _Card(
                padding: EdgeInsets.fromLTRB(
                  KalloSpacing.sp4,
                  KalloSpacing.sp3,
                  KalloSpacing.sp4,
                  0,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        SkeletonBar(width: 128, height: 40, radius: 9999),
                        SkeletonBar(width: 88, height: 16, radius: 9999),
                      ],
                    ),
                    SizedBox(height: KalloSpacing.sp1),
                    SizedBox(
                      height: 17.5,
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: SkeletonBar(
                          width: 112,
                          height: 12,
                          radius: 9999,
                        ),
                      ),
                    ),
                    SizedBox(height: _gap),
                    SkeletonBar(height: 170, radius: 12),
                    SizedBox(height: _gap + 1),
                    SizedBox(
                      height: 64,
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        spacing: KalloSpacing.sp2,
                        children: [
                          SkeletonBar(width: 152, height: 14, radius: 9999),
                          SkeletonBar(width: 232, height: 12, radius: 9999),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: _gap),
              // Macro rows.
              _Card(
                padding: const EdgeInsets.symmetric(
                  horizontal: KalloSpacing.sp4,
                ),
                child: _rows(3, leadingGlyph: true, height: 52),
              ),
            ],
            if (slot != PaneSlot.far) ...[
              if (slot != PaneSlot.near) const SizedBox(height: _gap),
              const Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  SkeletonBar(width: 96, height: 17, radius: 9999),
                  SkeletonBar(width: 76, height: 12, radius: 9999),
                ],
              ),
              const SizedBox(height: _gap),
              _Card(child: _rows(4, leadingGlyph: false)),
            ],
          ],
        ),
      ),
    );
  }

  /// A card of data rows: name + figure on one line, bar under them.
  Widget _rows(int count, {required bool leadingGlyph, double height = 56}) {
    return Column(
      children: [
        for (var i = 0; i < count; i++)
          SizedBox(
            height: height,
            child: Row(
              children: [
                if (leadingGlyph) ...[
                  const SkeletonCircle(size: KalloIcons.size),
                  const SizedBox(width: _gap),
                ],
                const Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Row(
                        children: [
                          SkeletonBar(width: 64, height: 14, radius: 9999),
                          Spacer(),
                          SkeletonBar(width: 88, height: 12, radius: 9999),
                        ],
                      ),
                      SizedBox(height: KalloSpacing.sp1_5),
                      SkeletonBar(height: 3, radius: 9999),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// The page's card shell — white, radius 22, no border and no shadow.
class _Card extends StatelessWidget {
  const _Card({
    required this.child,
    this.padding = const EdgeInsets.symmetric(
      horizontal: KalloSpacing.sp4,
      vertical: KalloSpacing.sp3,
    ),
  });

  final Widget child;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: kCardSurface,
        borderRadius: BorderRadius.circular(kCardRadius),
      ),
      child: child,
    );
  }
}
