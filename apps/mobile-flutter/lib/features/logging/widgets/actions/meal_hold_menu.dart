import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../shared/widgets/menu/kallo_hold_menu.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';

class MealHoldMenu extends StatelessWidget {
  const MealHoldMenu({
    super.key,
    required this.child,
    required this.removeLabel,
    this.onEdit,
    this.onRemove,
  });

  final Widget child;
  final String removeLabel;
  final VoidCallback? onEdit;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final rows = [
      if (onEdit case final edit?)
        KalloMorphMenuRow(
          label: 'logging.edit'.tr(),
          icon: LucideIcons.pencil300,
          onPick: edit,
        ),
      if (onRemove case final remove?)
        KalloMorphMenuRow(
          label: removeLabel,
          icon: LucideIcons.trash2300,
          destructive: true,
          onPick: remove,
        ),
    ];
    if (rows.isEmpty) return child;
    return Semantics(
      customSemanticsActions: {
        for (final row in rows)
          CustomSemanticsAction(label: row.label): row.onPick!,
      },
      child: KalloHoldMenu(rows: rows, child: child),
    );
  }
}
