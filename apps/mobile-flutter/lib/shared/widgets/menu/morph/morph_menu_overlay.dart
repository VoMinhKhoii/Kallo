import 'package:flutter/widgets.dart';

class MorphMenuOverlay {
  OverlayEntry? _entry;
  late Route<dynamic> _host;

  bool get isShown => _entry != null;

  void show(BuildContext context, WidgetBuilder builder) {
    if (_entry != null) return;
    final navigator = Navigator.of(context, rootNavigator: true);
    navigator.popUntil((route) {
      _host = route;
      return true;
    });
    final entry = _entry = OverlayEntry(builder: builder);
    navigator.overlay!.insert(entry, above: _host.overlayEntries.last);
    _host.overlayEntries.add(entry);
  }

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
