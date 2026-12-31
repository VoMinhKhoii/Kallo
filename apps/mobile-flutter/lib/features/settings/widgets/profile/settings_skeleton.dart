import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../shared/widgets/form/option/option_row_shell.dart';
import '../../../../shared/widgets/form/option_row.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/settings_spacing.dart';

class SettingsSkeleton extends StatelessWidget {
  const SettingsSkeleton({super.key});

  @override
  Widget build(BuildContext context) => Semantics(
    label: tr('common.loading'),
    child: ListView(
      padding: SettingsSpacing.rowList(context),
      children: [
        for (var group = 0; group < 2; group++) ...[
          if (group > 0) const SizedBox(height: KalloSpacing.sp6),
          SkeletonPulse(child: TextBone(kGroupLabel(), width: 96)),
          for (final width in const [0.4, 0.3, 0.35]) ...[
            const SizedBox(height: KalloSpacing.sp3),
            _option(width),
          ],
        ],
      ],
    ),
  );

  Widget _option(double width) => Container(
    padding: const EdgeInsets.symmetric(
      horizontal: OptionRowShell.inset - OptionRow.idleBorder,
      vertical: OptionRow.verticalInset - OptionRow.idleBorder,
    ),
    decoration: BoxDecoration(
      color: kCardSurface,
      borderRadius: BorderRadius.circular(KalloRadii.containerLg),
      border: Border.all(color: KalloColors.border),
    ),
    child: SkeletonPulse(
      child: Row(
        children: [
          const SkeletonCircle(size: OptionRowShell.radioSize),
          const SizedBox(width: KalloSpacing.sp3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextBone(dashBody(), widthFactor: width),
                const SizedBox(height: OptionRow.lineGap),
                TextBone(dashMeta(), widthFactor: width + 0.25),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}
