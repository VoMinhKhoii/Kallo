import 'dart:math' as math;

import 'package:flutter/animation.dart';
import 'package:flutter/foundation.dart';

import '../../../../theme/kallo_motion.dart';

class MorphMenuMotion {
  MorphMenuMotion(TickerProvider vsync)
    : _grow = AnimationController.unbounded(vsync: vsync, value: 0),
      _fade = AnimationController(
        vsync: vsync,
        duration: KalloMotion.press,
        reverseDuration: KalloMotion.instant,
      ),
      _turn = AnimationController.unbounded(vsync: vsync, value: 0),
      _swap = AnimationController(
        vsync: vsync,
        duration: _pageOut + KalloMotion.press,
        value: 1,
      );

  static const double _closedScale = 0.16;
  static const Duration _pageOut = Duration(milliseconds: 70);

  final AnimationController _grow;
  final AnimationController _fade;
  final AnimationController _turn;
  final AnimationController _swap;

  bool _nested = false;
  double _rootFrom = 1;
  double _nestedFrom = 0;

  late final Listenable changes = Listenable.merge([
    _grow,
    _fade,
    _turn,
    _swap,
  ]);

  double get opacity => _fade.value;
  double get scale =>
      math.max(_closedScale, _closedScale + (1 - _closedScale) * _grow.value);
  double get turn => _turn.value;
  double get rootOpacity => _pageOpacity(shown: !_nested, from: _rootFrom);
  double get nestedOpacity => _pageOpacity(shown: _nested, from: _nestedFrom);

  void open({required bool still, required VoidCallback onShown}) {
    if (_fade.isDismissed) {
      _showRoot();
    } else if (_nested) {
      turnTo(nested: false, still: still, onShown: () {});
    }
    _fade.forward().whenComplete(onShown);
    if (still) {
      _grow.value = 1;
    } else {
      _grow.springTo(1);
    }
  }

  void close({required bool still, required VoidCallback onClosed}) {
    _fade.reverse().whenComplete(() {
      if (!still) _grow.value = 0;
      onClosed();
    });
    if (!still) _grow.springTo(0);
  }

  void turnTo({
    required bool nested,
    required bool still,
    required VoidCallback onShown,
  }) {
    _rootFrom = rootOpacity;
    _nestedFrom = nestedOpacity;
    _nested = nested;
    _swap.forward(from: 0).whenComplete(onShown);
    final target = nested ? 1.0 : 0.0;
    if (still) {
      _turn.value = target;
    } else {
      _turn.springTo(target);
    }
  }

  void _showRoot() {
    _nested = false;
    _rootFrom = 1;
    _nestedFrom = 0;
    _turn.value = 0;
    _swap.value = 1;
  }

  double _pageOpacity({required bool shown, required double from}) {
    final spent = _swap.duration! * _swap.value;
    final out = (spent.inMicroseconds / _pageOut.inMicroseconds).clamp(0, 1);
    if (!shown) return from * (1 - out);
    final arriving = ((spent - _pageOut).inMicroseconds /
            KalloMotion.press.inMicroseconds)
        .clamp(0, 1);
    return from + (1 - from) * arriving;
  }

  void dispose() {
    _grow.dispose();
    _fade.dispose();
    _turn.dispose();
    _swap.dispose();
  }
}
