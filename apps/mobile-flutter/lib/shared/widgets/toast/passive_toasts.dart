import 'package:flutter/widgets.dart';

final Map<String, Future<void>> _showing = {};

Future<void>? passiveToastShowing(String key) => _showing[key];

void holdPassiveToast(String key, OverlayEntry entry, Future<void> closed) {
  _showing[key] = closed;
  entry.addListener(() {
    if (!entry.mounted && identical(_showing[key], closed)) {
      _showing.remove(key);
    }
  });
}
