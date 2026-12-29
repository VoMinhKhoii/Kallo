import 'package:flutter/widgets.dart';

/// [style] as a [Text] at [context] paints it: over the inherited style, and
/// bold where the system's Bold Text setting is on.
///
/// Anything measured for a [Text] (a balanced break, a caret's place in a
/// line) has to be measured in this, or it is measured in one weight and
/// drawn in another.
TextStyle paintedTextStyle(BuildContext context, TextStyle? style) {
  final resolved = DefaultTextStyle.of(context).style.merge(style);
  return MediaQuery.boldTextOf(context)
      ? resolved.merge(const TextStyle(fontWeight: FontWeight.bold))
      : resolved;
}
