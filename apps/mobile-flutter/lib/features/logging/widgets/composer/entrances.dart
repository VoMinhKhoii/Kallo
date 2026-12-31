import 'package:flutter/material.dart';

/// Reanimated-style entrance animations used across the logging feed.
///
/// These replicate the RN `react-native-reanimated` layout entrances (FadeIn,
/// FadeInLeft, FadeInUp) with a one-shot
/// [AnimationController]: opacity 0→1 plus an optional translation, after
/// an optional [delay]. No reduce-motion seam (Flutter has no direct equivalent
/// wired in this app).

enum _EntranceKind { fade, up, left }

class _Entrance extends StatefulWidget {
  const _Entrance({
    required this.child,
    required this.kind,
    required this.duration,
    this.delay = Duration.zero,
    this.offset = 16,
  });

  final Widget child;
  final _EntranceKind kind;
  final Duration duration;
  final Duration delay;
  final double offset;

  @override
  State<_Entrance> createState() => _EntranceState();
}

class _EntranceState extends State<_Entrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: widget.duration,
  );
  late final Animation<double> _curved = CurvedAnimation(
    parent: _c,
    curve: Curves.easeOut,
  );

  @override
  void initState() {
    super.initState();
    if (widget.delay == Duration.zero) {
      _c.forward();
    } else {
      Future<void>.delayed(widget.delay, () {
        if (mounted) _c.forward();
      });
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _curved,
      builder: (context, child) {
        final t = _curved.value;
        Offset translate = Offset.zero;
        switch (widget.kind) {
          case _EntranceKind.fade:
            break;
          case _EntranceKind.up:
            translate = Offset(0, (1 - t) * -widget.offset);
          case _EntranceKind.left:
            translate = Offset((1 - t) * -widget.offset, 0);
        }
        return Opacity(
          opacity: t.clamp(0, 1),
          child: Transform.translate(offset: translate, child: child),
        );
      },
      child: widget.child,
    );
  }
}

/// Opacity 0→1.
class FadeIn extends StatelessWidget {
  const FadeIn({
    super.key,
    required this.child,
    this.duration = const Duration(milliseconds: 200),
    this.delay = Duration.zero,
  });
  final Widget child;
  final Duration duration;
  final Duration delay;

  @override
  Widget build(BuildContext context) => _Entrance(
    kind: _EntranceKind.fade,
    duration: duration,
    delay: delay,
    child: child,
  );
}

/// Opacity 0→1 + slide down from above.
class FadeInUp extends StatelessWidget {
  const FadeInUp({
    super.key,
    required this.child,
    this.duration = const Duration(milliseconds: 350),
    this.delay = Duration.zero,
    this.offset = 8,
  });
  final Widget child;
  final Duration duration;
  final Duration delay;
  final double offset;

  @override
  Widget build(BuildContext context) => _Entrance(
    kind: _EntranceKind.up,
    duration: duration,
    delay: delay,
    offset: offset,
    child: child,
  );
}

/// Opacity 0→1 + slide in from the left (the streaming waterfall).
class FadeInLeft extends StatelessWidget {
  const FadeInLeft({
    super.key,
    required this.child,
    this.duration = const Duration(milliseconds: 250),
    this.delay = Duration.zero,
    this.offset = 16,
  });
  final Widget child;
  final Duration duration;
  final Duration delay;
  final double offset;

  @override
  Widget build(BuildContext context) => _Entrance(
    kind: _EntranceKind.left,
    duration: duration,
    delay: delay,
    offset: offset,
    child: child,
  );
}
