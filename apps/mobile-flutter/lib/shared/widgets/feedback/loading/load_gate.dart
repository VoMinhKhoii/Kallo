import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_motion.dart';

typedef LoadBuilder<T> =
    Widget Function(BuildContext context, T? shown, {required bool held});

class LoadGate<T extends Object> extends StatefulWidget {
  const LoadGate({
    super.key,
    required this.value,
    required this.builder,
    this.holds = false,
    this.overdue = false,
  });

  final T? value;
  final LoadBuilder<T> builder;
  final bool holds;
  final bool overdue;

  @override
  State<LoadGate<T>> createState() => LoadGateState<T>();
}

class LoadGateState<T extends Object> extends State<LoadGate<T>> {
  Timer? _timer;
  T? _last;
  bool _marks = false;
  bool _keeping = false;
  bool _handsOver = false;

  @override
  void initState() {
    super.initState();
    _last = widget.value;
    if (widget.value != null) return;
    if (widget.overdue || _follows()) {
      _showMarks();
    } else {
      _wait();
    }
  }

  @override
  void didUpdateWidget(LoadGate<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.value == null) {
      if (oldWidget.value != null && !_marks) _wait();
    } else if (!_keeping) {
      _settle();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  bool _follows() {
    var follows = false;
    context.visitAncestorElements((element) {
      if (element is StatefulElement && element.state is LoadGateState) {
        final outer = element.state as LoadGateState;
        follows = outer._handsOver || outer._marks;
      }
      return !follows;
    });
    return follows;
  }

  void _wait() {
    _timer?.cancel();
    _timer = Timer(KalloMotion.loadWait, () => setState(_showMarks));
  }

  void _showMarks() {
    _marks = true;
    _keeping = true;
    _timer?.cancel();
    _timer = Timer(
      KalloMotion.loadKeep,
      () => setState(() {
        _keeping = false;
        if (widget.value != null) _settle();
      }),
    );
  }

  void _settle() {
    _timer?.cancel();
    _last = widget.value;
    if (!_marks) return;
    _marks = false;
    _handsOver = true;
    WidgetsBinding.instance.addPostFrameCallback((_) => _handsOver = false);
  }

  @override
  Widget build(BuildContext context) {
    final waiting = widget.value == null && !_marks;
    final held = waiting && widget.holds && _last != null;
    final shown =
        held
            ? _last
            : _marks
            ? null
            : widget.value;
    return MarksVisible(
      visible: !waiting,
      child: Builder(
        builder: (context) => widget.builder(context, shown, held: held),
      ),
    );
  }
}

class MarksVisible extends InheritedWidget {
  const MarksVisible({super.key, required this.visible, required super.child});

  final bool visible;

  static bool of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<MarksVisible>()?.visible ??
      true;

  @override
  bool updateShouldNotify(MarksVisible old) => old.visible != visible;
}
