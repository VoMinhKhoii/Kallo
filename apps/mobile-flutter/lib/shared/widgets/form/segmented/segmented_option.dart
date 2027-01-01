import 'package:flutter/widgets.dart';

class OptionStripItem {
  final String value;
  final String label;
  final IconData? icon;
  final IconData? activeIcon;
  final Widget? badge;

  const OptionStripItem({
    required this.value,
    required this.label,
    this.icon,
    this.activeIcon,
    this.badge,
  });

  IconData? glyph(bool selected) => selected ? activeIcon ?? icon : icon;
}
