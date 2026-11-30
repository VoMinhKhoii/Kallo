import 'package:flutter/widgets.dart';

import '../typography/balanced_text.dart';

/// The bubble's line, set on the line breaks [BalancedText] picks for the
/// WHOLE line, and as wide as those lines: the bubble hugs them.
///
/// Laid out greedily, a two-line bubble ended on one word ("speak?",
/// "calo.") under a full-width first line. Balanced, its lines come out
/// about even.
///
/// The typewriter shows only a prefix, so the breaks cannot come from the
/// prefix: they would move as each word arrived. A copy of the whole line,
/// never seen, gives the box its size; over it the line is set again in
/// that box with the untyped rest transparent, so it takes the same breaks
/// from the first letter to the last. The caret takes no width, so it
/// cannot move a break either.
class BubbleLine extends StatelessWidget {
  const BubbleLine({
    super.key,
    required this.text,
    required this.revealed,
    required this.style,
    this.caret,
  });

  /// The whole line.
  final String text;

  /// Grapheme clusters shown so far.
  final int revealed;
  final TextStyle style;

  /// Drawn after the typed prefix while the line is still typing.
  final Widget? caret;

  /// The caret splits the text run it stands in, and the kerning across the
  /// split is lost: a line can come out a hair wider than it was measured.
  /// The typed copy gets this much more room than the box, so that hair
  /// never costs it a line.
  static const double _slack = 1;

  @override
  Widget build(BuildContext context) {
    final chars = text.characters;
    final hidden = style.copyWith(color: const Color(0x00000000));
    return Stack(
      clipBehavior: Clip.none,
      children: [
        BalancedText(text, style: hidden, hug: true),
        Positioned(
          left: 0,
          top: 0,
          right: -_slack,
          bottom: 0,
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(text: chars.take(revealed).string),
                if (caret != null)
                  WidgetSpan(
                    alignment: PlaceholderAlignment.middle,
                    child: SizedOverflowBox(
                      size: Size.zero,
                      alignment: Alignment.centerLeft,
                      child: caret,
                    ),
                  ),
                TextSpan(text: chars.skip(revealed).string, style: hidden),
              ],
            ),
            style: style,
          ),
        ),
      ],
    );
  }
}
