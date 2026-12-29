import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../list/list_row.dart';
import '../kallo_menu_surface.dart';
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
  });

  final KalloMorphMenuPage page;
  final bool active;
  final Key entryKey;
  final ValueChanged<KalloMorphMenuRow> onPick;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final entry = page.rows.indexWhere((row) => row.checked ?? false);
    return ConstrainedBox(
      constraints: BoxConstraints(minWidth: page.minWidth),
      child: IntrinsicWidth(
        child: SlidePickList(
          active: active,
          items: [
            if (page.title case final title?) ...[
              SlidePickItem(
                onPick: onBack,
                child: _BackRow(title: title, onBack: onBack),
              ),
              const SlidePickItem(child: _Rule()),
            ],
            if (page.header case final header?) ...[
              SlidePickItem(child: _Header(text: header)),
              const SlidePickItem(child: _Rule()),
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

class _Rule extends StatelessWidget {
  const _Rule();

  @override
  Widget build(BuildContext context) => const Padding(
    padding: EdgeInsets.symmetric(
      vertical: KalloSpacing.sp1_5,
      horizontal: KalloSpacing.sp5,
    ),
    child: KalloMenuHairline(),
  );
}

class _Header extends StatelessWidget {
  const _Header({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(
      KalloSpacing.sp5,
      KalloSpacing.sp2_5,
      KalloSpacing.sp5,
      KalloSpacing.sp1_5,
    ),
    child: Text(text, style: dashMeta()),
  );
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
      label: [
        row.label,
        if (row.detail case final detail?) detail,
        if (row.badgeLabel case final badge?) badge,
      ].join(', '),
      hint: row.description,
      onTap: onPick,
      excludeSemantics: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp5),
        child: ListRow(
          icon: row.icon,
          danger: row.destructive,
          label: row.label,
          subline: row.description,
          labelTrailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (row.detail case final detail?)
                Text(detail, style: dashMeta()),
              if (row.badge case final badge?) badge,
              if (checked && (row.badge != null || row.detail != null))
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
                )
              else if (row.detail != null && row.checked != null)
                const SizedBox(width: KalloIcons.action + KalloSpacing.sp2),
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
