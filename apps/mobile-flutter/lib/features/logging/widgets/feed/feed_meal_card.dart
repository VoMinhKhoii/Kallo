import 'package:flutter/material.dart';

import '../../data/logging_models.dart';
import '../composer/entrances.dart';
import '../../logic/feed/view_state.dart';
import '../../logic/meal_edit/meal_edit_sources.dart' show AmountEditSave;
import '../persisted/persisted_meal_card.dart';

/// One saved meal in the day's feed — the cheat card or the regular persisted
/// card, whichever the meal is, fading in when it is new to the day on screen.
class FeedMealCard extends StatefulWidget {
  const FeedMealCard({
    super.key,
    required this.meal,
    required this.onRemove,
    required this.onUpdate,
    required this.onLogAgain,
    this.arrivals,
  });

  final PersistedMeal meal;
  final VoidCallback onRemove;
  final AmountEditSave onUpdate;
  final Future<void> Function() onLogAgain;
  final FeedArrivals? arrivals;

  @override
  State<FeedMealCard> createState() => _FeedMealCardState();
}

class _FeedMealCardState extends State<FeedMealCard> {
  late final bool _arrives = widget.arrivals?.take(widget.meal.id) ?? false;

  @override
  Widget build(BuildContext context) {
    final card = PersistedMealCard(
      meal: widget.meal,
      onRemove: widget.onRemove,
      onUpdate: widget.onUpdate,
      onLogAgain: widget.onLogAgain,
    );
    return _arrives ? FadeIn(child: card) : card;
  }
}
