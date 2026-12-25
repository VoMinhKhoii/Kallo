import 'package:flutter/widgets.dart';

enum MorphMenuThen { close, next, stay }

class KalloMorphMenuRow {
  const KalloMorphMenuRow({
    required this.label,
    required this.onPick,
    this.description,
    this.icon,
    this.badge,
    this.badgeLabel,
    this.checked,
    this.then = MorphMenuThen.close,
  });

  final String label;
  final String? description;
  final IconData? icon;
  final Widget? badge;
  final String? badgeLabel;
  final bool? checked;
  final MorphMenuThen then;
  final VoidCallback onPick;
}

class KalloMorphMenuPage {
  const KalloMorphMenuPage({required this.rows, this.title});

  final String? title;
  final List<KalloMorphMenuRow> rows;
}
