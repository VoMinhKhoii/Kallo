import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_motion.dart';
import 'load_gate.dart';

class LoadSwap extends StatelessWidget {
  const LoadSwap({
    super.key,
    required this.placeholder,
    required this.child,
    this.overdue = false,
  });

  final Widget placeholder;
  final Widget? child;
  final bool overdue;

  @override
  Widget build(BuildContext context) => LoadGate<Widget>(
    value: child,
    overdue: overdue,
    builder:
        (context, shown, {required held}) => Dissolve(
          placeholder: shown == null ? placeholder : null,
          child: shown,
        ),
  );
}

class HeldSwap<T extends Object> extends StatelessWidget {
  const HeldSwap({
    super.key,
    required this.value,
    required this.placeholder,
    required this.builder,
    this.keyOf,
  });

  final T? value;
  final Widget placeholder;
  final Widget Function(T shown) builder;
  final Object Function(T shown)? keyOf;

  @override
  Widget build(BuildContext context) => LoadGate<T>(
    value: value,
    holds: true,
    builder:
        (context, shown, {required held}) => Dissolve(
          placeholder: shown == null ? placeholder : null,
          child:
              shown == null
                  ? null
                  : IgnorePointer(
                    key: ValueKey(keyOf?.call(shown)),
                    ignoring: held,
                    child: builder(shown),
                  ),
        ),
  );
}

class Dissolve extends StatefulWidget {
  const Dissolve({super.key, required this.placeholder, required this.child});

  final Widget? placeholder;
  final Widget? child;

  @override
  State<Dissolve> createState() => _DissolveState();
}

class _DissolveState extends State<Dissolve>
    with SingleTickerProviderStateMixin {
  late final AnimationController _shown = AnimationController(
    vsync: this,
    duration: KalloMotion.quick,
    value: 1,
  );
  late final Animation<double> _opacity = CurvedAnimation(
    parent: _shown,
    curve: KalloEase.standard,
  );
  final _placeholderKey = GlobalKey();
  Widget? _leaving;
  Size _size = Size.zero;
  bool _marked = false;

  @override
  void didUpdateWidget(Dissolve old) {
    super.didUpdateWidget(old);
    if (widget.placeholder != null) {
      _leaving = null;
      return;
    }
    if (old.placeholder == null ||
        !_marked ||
        MediaQuery.disableAnimationsOf(context)) {
      return;
    }
    final box = _placeholderKey.currentContext?.findRenderObject();
    if (box is! RenderBox || !box.hasSize) return;
    _leaving = old.placeholder;
    _size = box.size;
    _shown.reverse(from: 1).whenComplete(() {
      if (mounted) setState(() => _leaving = null);
    });
  }

  @override
  void dispose() {
    _shown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    _marked = MarksVisible.of(context);
    final placeholder = widget.placeholder;
    return Stack(
      fit: StackFit.passthrough,
      clipBehavior: Clip.none,
      children: [
        KeyedSubtree(
          key: placeholder == null ? const ValueKey(true) : _placeholderKey,
          child: placeholder ?? widget.child ?? const SizedBox.shrink(),
        ),
        if (_leaving case final leaving?)
          Positioned(
            left: 0,
            top: 0,
            width: _size.width,
            height: _size.height,
            child: IgnorePointer(
              child: ExcludeSemantics(
                child: FadeTransition(
                  opacity: _opacity,
                  child: KeyedSubtree(key: _placeholderKey, child: leaving),
                ),
              ),
            ),
          ),
      ],
    );
  }
}
