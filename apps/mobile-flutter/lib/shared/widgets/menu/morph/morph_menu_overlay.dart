import 'package:flutter/widgets.dart';

class MorphMenuOverlay {
  MorphMenuOverlay({required this.builder, required this.onBack});

  final WidgetBuilder builder;
  final bool Function() onBack;
  OverlayEntry? _entry;
  late Route<dynamic> _host;

  static Rect measure(BuildContext target) {
    final box = target.findRenderObject()! as RenderBox;
    final overlay =
        Overlay.of(target, rootOverlay: true).context.findRenderObject();
    return MatrixUtils.transformRect(
      box.getTransformTo(overlay),
      Offset.zero & box.size,
    );
  }

  bool get isShown => _entry != null;

  void show(BuildContext context) {
    if (_entry != null) return;
    final navigator = Navigator.of(context, rootNavigator: true);
    navigator.popUntil((route) {
      _host = route;
      return true;
    });
    final entry = _entry = OverlayEntry(builder: _build);
    navigator.overlay!.insert(entry, above: _host.overlayEntries.last);
    _host.overlayEntries.add(entry);
  }

  Widget _build(BuildContext context) {
    final layer = builder(context);
    return Router.maybeOf(context)?.backButtonDispatcher == null
        ? layer
        : BackButtonListener(onBackButtonPressed: _back, child: layer);
  }

  Future<bool> _back() async => _host.isCurrent && onBack();

  void redraw() => _entry?.markNeedsBuild();

  void redrawNextFrame() =>
      WidgetsBinding.instance.addPostFrameCallback((_) => redraw());

  void hide() {
    final entry = _entry;
    _entry = null;
    if (entry == null || !_host.isActive) return;
    _host.overlayEntries.remove(entry);
    entry
      ..remove()
      ..dispose();
  }
}
