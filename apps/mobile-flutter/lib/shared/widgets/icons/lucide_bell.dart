import 'package:flutter/widgets.dart';

import 'tinted_svg.dart';

/// The Lucide `bell`, outline, at the 300 weight (stroke 1.5) the rest of
/// the app's glyphs use.
///
/// Not `LucideIcons.bell300`: in `lucide_icons_flutter` 3.1.14+2 the bell's
/// outer contour in `LucideVariable-w300.ttf` winds the same way as the hole
/// inside it, so the font's nonzero fill paints the hole too and the glyph
/// draws as a solid black bell among outline icons. Measured with fontTools
/// (contour areas −399729 and −249513, same sign; the w400 glyph has them
/// opposite) and FreeType (16537 inked pixels at w300 against 8590 at w400).
/// `bellRing` and `merge` in the same file have the same fault; no other
/// glyph does. This is Lucide's own path, drawn as the web's lucide-react
/// draws it. Retire it once the package's w300 bell renders as an outline.
class LucideBell extends StatelessWidget {
  const LucideBell({required this.size, required this.color, super.key});

  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) => TintedSvg(
    svg: _svg,
    size: size,
    color: color,
    // The row it leads carries the label.
    excludeFromSemantics: true,
  );
}

const String _svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" '
    'stroke="#000" stroke-width="1.5" stroke-linecap="round" '
    'stroke-linejoin="round">'
    '<path d="M10.268 21a2 2 0 0 0 3.464 0"/>'
    '<path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673'
    'C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 '
    '7.326"/></svg>';
