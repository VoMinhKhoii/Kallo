import 'package:flutter/widgets.dart';

import '../../../theme/kallo_motion.dart';

class SpringValue extends StatefulWidget {
  const SpringValue({
    super.key,
    required this.target,
    required this.builder,
    this.wait = Duration.zero,
    this.spring = KalloSpring.control,
    this.child,
  });

  final double target;
  final Duration wait;
  final SpringDescription spring;
  final ValueWidgetBuilder<double> builder;
  final Widget? child;

  @override
  State<SpringValue> createState() => _SpringValueState();
}

class _SpringValueState extends State<SpringValue>
    with SingleTickerProviderStateMixin {
  late final _spring = AnimationController.unbounded(
    vsync: this,
    value: widget.target,
  );

  @override
  void didUpdateWidget(SpringValue oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.target == widget.target) return;
    _spring.springTo(
      widget.target,
      still: MediaQuery.disableAnimationsOf(context),
      wait: widget.wait,
      spring: widget.spring,
    );
  }

  @override
  void dispose() {
    _spring.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ValueListenableBuilder(
    valueListenable: _spring,
    builder: widget.builder,
    child: widget.child,
  );
}
