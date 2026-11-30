import 'package:flutter/material.dart';

import 'grouped_list_card.dart';

/// The fill behind a [ListRow] while it is pressed.
///
/// It runs edge to edge of the card, past the card's own side padding, so the
/// card's clip gives it the card's corners: inside the padding it read as a
/// square tab stuck to the card.
///
/// A selected row gets no fill: beside its open detail the heavier label is
/// enough, and a standing wash read as a beige slab (owner, 2026-11-30).
class ListRowWash extends StatelessWidget {
  const ListRowWash({super.key, required this.color, required this.pressed});

  final Color color;
  final bool pressed;

  @override
  Widget build(BuildContext context) => Positioned(
    left: -GroupedListCard.contentInset,
    right: -GroupedListCard.contentInset,
    top: 0,
    bottom: 0,
    child: AnimatedContainer(
      duration: const Duration(milliseconds: 150),
      color: pressed ? color : Colors.transparent,
    ),
  );
}
