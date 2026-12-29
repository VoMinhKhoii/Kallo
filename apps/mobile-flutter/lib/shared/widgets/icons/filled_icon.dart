import 'package:flutter/widgets.dart';

import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import 'tinted_svg.dart';

part 'filled_icons.g.dart';

@immutable
final class FilledGlyph {
  const FilledGlyph._(this._path);

  final String _path;

  String get _svg =>
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
      '<path fill="#000" fill-rule="evenodd" d="$_path"/></svg>';

  void precache() => precacheTintedSvg(_svg);
}

class FilledIcon extends StatelessWidget {
  const FilledIcon(
    this.glyph, {
    this.size = KalloIcons.primary,
    this.color,
    this.semanticsLabel,
    super.key,
  });

  final FilledGlyph glyph;
  final double size;
  final Color? color;
  final String? semanticsLabel;

  @override
  Widget build(BuildContext context) => TintedSvg(
    svg: glyph._svg,
    size: size,
    color: color ?? KalloColors.text,
    semanticsLabel: semanticsLabel,
    excludeFromSemantics: semanticsLabel == null,
  );
}
