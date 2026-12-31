import 'package:flutter/widgets.dart';

class OnceLanded extends StatefulWidget {
  const OnceLanded({super.key, required this.builder});

  final Widget Function(BuildContext context, {required bool landed}) builder;

  @override
  State<OnceLanded> createState() => _OnceLandedState();
}

class _OnceLandedState extends State<OnceLanded> {
  static const double _arrived = 0.6;

  Animation<double>? _slide;
  bool _landed = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_landed || _slide != null) return;
    final page = ModalRoute.of(context);
    final slide = page?.animation;
    if (slide == null || !page!.offstage && slide.value >= _arrived) {
      _landed = true;
    } else {
      _slide = slide..addListener(_follow);
    }
  }

  void _follow() {
    if (_slide!.value < _arrived) return;
    _leave();
    setState(() => _landed = true);
  }

  void _leave() {
    _slide?.removeListener(_follow);
    _slide = null;
  }

  @override
  void dispose() {
    _leave();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      widget.builder(context, landed: _landed);
}
