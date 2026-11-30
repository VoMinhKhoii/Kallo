import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import 'first_fit.dart';

/// A quiet line under the nutrient grid attributing the daily targets to
/// recognized reference intakes (WHO/FAO · Vietnam RDA · NASEM DRI). Tapping it
/// opens the full citations — the "these are reliable sources" affordance.
class SourceAttribution extends StatelessWidget {
  const SourceAttribution({super.key});

  @override
  Widget build(BuildContext context) {
    // A tappable line still owes the finger 44pt, even where its glyphs are 13
    // because they sit inside a text run.
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => _showCitations(context),
      child: Container(
        constraints: const BoxConstraints(minHeight: 44),
        alignment: Alignment.center,
        child: _caption(),
      ),
    );
  }

  static const double _icon = 13;
  static const String _dot = ' · ';

  /// The caption on one line where it fits. Where it does not, it breaks
  /// BETWEEN two source names and the dot at the break is left out: after the
  /// first name if both lines then fit, else after the second. Wrapped as
  /// plain text it ended a line on "·" or started the next one with it.
  Widget _caption() {
    final names = tr('nutrition.sources.caption').split(RegExp(r'\s*·\s*'));
    return FirstFit(
      children: [
        _line(names, first: true, last: true),
        for (var cut = 1; cut < names.length; cut++)
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              _line(names.sublist(0, cut), first: true, last: false),
              _line(names.sublist(cut), first: false, last: true),
            ],
          ),
        // No break fits (a very narrow window, very large text): one
        // paragraph that wraps where it must.
        _line(names, first: true, last: true, wraps: true),
      ],
    );
  }

  /// The two icons are INLINE SPANS, not Row children. As a Row the caption
  /// was the only flexible cell, so once the string wrapped, the shield and
  /// the info glyph pinned to the two outer edges and the second line floated
  /// between them. Inside the paragraph they sit on the line with the words.
  Widget _line(
    List<String> names, {
    required bool first,
    required bool last,
    bool wraps = false,
  }) => Text.rich(
    TextSpan(
      children: [
        if (first) ...[
          WidgetSpan(
            alignment: PlaceholderAlignment.middle,
            child: Icon(
              LucideIcons.shieldCheck300,
              size: _icon,
              color: kInkMuted,
            ),
          ),
          const WidgetSpan(child: SizedBox(width: KalloSpacing.sp1_5)),
        ],
        TextSpan(text: names.join(_dot)),
        if (last) ...[
          const TextSpan(text: ' '),
          WidgetSpan(
            alignment: PlaceholderAlignment.middle,
            child: Icon(LucideIcons.info300, size: _icon, color: kInkMuted),
          ),
        ],
      ],
    ),
    textAlign: TextAlign.center,
    softWrap: wraps,
    maxLines: wraps ? null : 1,
    style: dashMeta(color: kInkMuted),
  );
}

void _showCitations(BuildContext context) {
  final bottomInset = MediaQuery.of(context).padding.bottom;
  showNhamSheet<void>(
    context,
    builder:
        (_) => KalloSheetSurface(
          // Citation list grows with the data source count — scroll, don't clip.
          scrollable: true,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              KalloSheetHeader(title: tr('nutrition.sources.title')),
              Padding(
                padding: EdgeInsets.fromLTRB(
                  KalloSpacing.sp5,
                  KalloSpacing.sp1,
                  KalloSpacing.sp5,
                  bottomInset + KalloSpacing.sp5,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(tr('nutrition.sources.intro'), style: dashMeta()),
                    const SizedBox(height: KalloSpacing.sp4),
                    _Citation(
                      label: tr('nutrition.targetSources.whoFao'),
                      detail: tr('nutrition.sources.whoFao'),
                    ),
                    _Citation(
                      label: tr('nutrition.targetSources.vietnamRda'),
                      detail: tr('nutrition.sources.vietnamRda'),
                    ),
                    _Citation(
                      label: tr('nutrition.targetSources.nasem'),
                      detail: tr('nutrition.sources.nasem'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
  );
}

class _Citation extends StatelessWidget {
  const _Citation({required this.label, required this.detail});

  final String label;
  final String detail;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: KalloSpacing.sp3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: kSectionHeader()),
          const SizedBox(height: 2),
          Text(detail, style: dashMeta(color: kInkMuted)),
        ],
      ),
    );
  }
}
