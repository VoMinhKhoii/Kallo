import 'package:flutter/widgets.dart';

class MorphMenuRoute extends OverlayRoute<void> {
  MorphMenuRoute({
    required this.builder,
    required bool takesFocus,
    required this.inner,
    required this.onLeaveInner,
    required this.onClosing,
    required this.onGone,
  }) : _focus = takesFocus ? FocusScopeNode() : null,
       super(requestFocus: false);

  final WidgetBuilder builder;
  final FocusScopeNode? _focus;
  final bool Function() inner;
  final VoidCallback onLeaveInner;
  final void Function(VoidCallback done) onClosing;
  final VoidCallback onGone;

  static Rect measure(BuildContext target) {
    final box = target.findRenderObject()! as RenderBox;
    final overlay =
        Overlay.of(target, rootOverlay: true).context.findRenderObject();
    return MatrixUtils.transformRect(
      box.getTransformTo(overlay),
      Offset.zero & box.size,
    );
  }

  @override
  Iterable<OverlayEntry> createOverlayEntries() => [
    OverlayEntry(
      builder: (context) {
        final layer = builder(context);
        return _focus == null ? layer : FocusScope(node: _focus, child: layer);
      },
    ),
  ];

  @override
  TickerFuture didPush() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (isActive) _focus?.requestFocus();
    });
    return super.didPush();
  }

  @override
  bool get finishedWhenPopped => false;

  @override
  RoutePopDisposition get popDisposition =>
      inner() ? RoutePopDisposition.doNotPop : RoutePopDisposition.pop;

  @override
  void onPopInvokedWithResult(bool didPop, void result) {
    if (!didPop) onLeaveInner();
    super.onPopInvokedWithResult(didPop, result);
  }

  @override
  bool didPop(void result) {
    onClosing(finish);
    return super.didPop(result);
  }

  void finish() {
    if (isActive || navigator == null) return;
    navigator!.finalizeRoute(this);
  }

  void redraw() => overlayEntries.firstOrNull?.markNeedsBuild();

  void drop() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (isActive) navigator!.removeRoute(this);
  });

  @override
  void dispose() {
    super.dispose();
    _focus?.dispose();
    onGone();
  }
}
