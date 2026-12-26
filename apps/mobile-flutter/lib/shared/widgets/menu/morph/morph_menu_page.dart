import 'package:flutter/widgets.dart';

enum MorphMenuThen { close, next, stay }

class KalloMorphMenuRow {
  const KalloMorphMenuRow({
    required this.label,
    this.onPick,
    this.description,
    this.detail,
    this.icon,
    this.badge,
    this.badgeLabel,
    this.checked,
    this.destructive = false,
    this.then = MorphMenuThen.close,
  });

  final String label;
  final String? description;
  final String? detail;
  final IconData? icon;
  final Widget? badge;
  final String? badgeLabel;
  final bool? checked;
  final bool destructive;
  final MorphMenuThen then;
  final VoidCallback? onPick;
}

class KalloMorphMenuPage {
  const KalloMorphMenuPage({
    required this.rows,
    this.title,
    this.header,
    this.minWidth = 200,
  });

  final String? title;
  final String? header;
  final double minWidth;
  final List<KalloMorphMenuRow> rows;
}

class KalloMorphMenuHandle {
  const KalloMorphMenuHandle({
    required this.triggerKey,
    required this.isOpen,
    required this.toggle,
  });

  final Key triggerKey;
  final bool isOpen;
  final void Function({KalloMorphMenuPage? page, GlobalKey? from}) toggle;
}

class MorphMenuHeld {
  const MorphMenuHeld({required this.child, this.inset = EdgeInsets.zero});

  final Widget child;
  final EdgeInsets inset;
}
