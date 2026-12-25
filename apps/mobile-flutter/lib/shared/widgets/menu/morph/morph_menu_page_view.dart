import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../list/list_row.dart';
import '../kallo_menu_card.dart';
import 'morph_menu_page.dart';
import 'slide_pick_list.dart';

class MorphMenuPageView extends StatelessWidget {
  const MorphMenuPageView({
    super.key,
    required this.page,
    required this.active,
    required this.entryKey,
    required this.onPick,
    this.onBack,
    this.minWidth = 0,
  });

  final KalloMorphMenuPage page;
  final bool active;
  final Key entryKey;
  final ValueChanged<KalloMorphMenuRow> onPick;
  final VoidCallback? onBack;
  final double minWidth;

  @override
  Widget build(BuildContext context) {
    final entry = page.rows.indexWhere((row) => row.checked ?? false);
    return ConstrainedBox(
      constraints: BoxConstraints(minWidth: minWidth),
      child: IntrinsicWidth(
        child: SlidePickList(
          active: active,
          items: [
            if (page.title case final title?) ...[
              SlidePickItem(
                onPick: onBack,
                child: _BackRow(title: title, onBack: onBack),
              ),
              const SlidePickItem(
                child: Padding(
                  padding: EdgeInsets.symmetric(
                    vertical: KalloSpacing.sp1_5,
                    horizontal: KalloSpacing.sp5,
                  ),
                  child: KalloMenuHairline(),
                ),
              ),
            ],
            for (final (i, row) in page.rows.indexed)
              SlidePickItem(
                onPick: () => onPick(row),
                child: _Row(
                  key: i == (entry < 0 ? 0 : entry) ? entryKey : null,
                  row: row,
                  onPick: () => onPick(row),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({super.key, required this.row, required this.onPick});

  final KalloMorphMenuRow row;
  final VoidCallback onPick;

  @override
  Widget build(BuildContext context) {
    final checked = row.checked ?? false;
    return Semantics(
      button: true,
      checked: row.checked,
      inMutuallyExclusiveGroup: row.checked == null ? null : true,
      label:
          row.badgeLabel == null
              ? row.label
              : '${row.label}, ${row.badgeLabel}',
      hint: row.description,
      onTap: onPick,
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp5),
        child: ListRow(
          icon: row.icon,
          label: row.label,
          subline: row.description,
          labelTrailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (row.badge case final badge?) badge,
              if (row.badge != null && checked)
                const SizedBox(width: KalloSpacing.sp2),
              if (checked)
                Icon(
                  LucideIcons.check300,
                  size: KalloIcons.action,
                  color: KalloColors.text,
                )
              else if (row.then == MorphMenuThen.next)
                Icon(
                  LucideIcons.chevronRight300,
                  size: KalloIcons.tertiary,
                  color: kInkMuted,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BackRow extends StatelessWidget {
  const _BackRow({required this.title, required this.onBack});

  final String title;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: title,
    hint: MaterialLocalizations.of(context).backButtonTooltip,
    onTap: onBack,
    excludeSemantics: true,
    child: Container(
      constraints: const BoxConstraints(minHeight: 52),
      padding: const EdgeInsets.fromLTRB(
        KalloSpacing.sp4,
        KalloSpacing.sp2,
        KalloSpacing.sp5,
        KalloSpacing.sp2,
      ),
      child: Row(
        children: [
          Icon(
            LucideIcons.chevronLeft300,
            size: KalloIcons.action,
            color: KalloColors.text,
          ),
          const SizedBox(width: KalloSpacing.sp2),
          Expanded(
            child: Text(title, style: dashBody(weight: FontWeight.w600)),
          ),
        ],
      ),
    ),
  );
}
