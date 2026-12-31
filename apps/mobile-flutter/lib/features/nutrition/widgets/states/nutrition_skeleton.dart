import '../../../../shared/widgets/panes/pane_slot.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/logic/macro_composition.dart';
import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../dashboard/logic/dashboard_spacing.dart';
import 'nutrient_grid_bones.dart';

class NutritionSkeleton extends StatelessWidget {
  const NutritionSkeleton({super.key, this.slot = PaneSlot.single});
  final PaneSlot slot;

  static const double _gap = KalloSpacing.sp3;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: tr('nutrition.loading'),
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
              child: SkeletonPulse(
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
            ),
            const SizedBox(height: _gap),
            _Card(
              padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp4),
              child: _rows(),
            ),
          ],
          if (slot != PaneSlot.far) ...[
            if (slot != PaneSlot.near)
              const SizedBox(height: DashboardSpacing.sectionBreak),
            Container(
              height: slot == PaneSlot.near ? KalloIcons.hit : null,
              alignment: Alignment.centerLeft,
              child: SkeletonPulse(
                child: TextBone(kSectionHeader(), width: 76),
              ),
            ),
            if (slot != PaneSlot.near) const SizedBox(height: _gap),
            const NutrientGridBones(),
          ],
        ],
      ),
    );
  }

  Widget _rows() => Column(
    children: [
      for (final key in kCompositionKeys)
        SizedBox(
          height: 52,
          child: Row(
            children: [
              Icon(
                kMacroIcons[key],
                size: KalloIcons.size,
                color: kCompositionColors[key],
              ),
              const SizedBox(width: _gap),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Row(
                      children: [
                        Text(tr('nutrition.macros.$key'), style: dashBody()),
                        const Spacer(),
                        SkeletonPulse(child: TextBone(dashMeta(), width: 72)),
                      ],
                    ),
                    const SizedBox(height: KalloSpacing.sp1_5),
                    const SkeletonBar(height: 3, radius: 9999),
                  ],
                ),
              ),
            ],
          ),
        ),
    ],
  );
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
