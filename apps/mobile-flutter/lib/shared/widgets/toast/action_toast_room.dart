import 'package:flutter/widgets.dart';

class ActionToastRoom extends ChangeNotifier {
  final Map<Object, double> _heights = {};

  double get height => heightAbove(null);

  double heightAbove(Object? toast) => _heights.keys
      .takeWhile((held) => held != toast)
      .fold(0, (sum, held) => sum + _heights[held]!);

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
