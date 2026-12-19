import 'dart:math' as math;

import 'package:flutter/widgets.dart';

class ActionToastRoom extends ChangeNotifier {
  final Map<Object, double> _heights = {};

  double get height => _heights.values.fold(0, math.max);

  void claim(Object toast, double height) {
    if (_heights[toast] == height) return;
    _heights[toast] = height;
    notifyListeners();
  }

  void releaseOnDispose(Object toast) {
    if (_heights.remove(toast) == null) return;
    WidgetsBinding.instance.addPostFrameCallback((_) => notifyListeners());
  }
}

final actionToastRoom = ActionToastRoom();
