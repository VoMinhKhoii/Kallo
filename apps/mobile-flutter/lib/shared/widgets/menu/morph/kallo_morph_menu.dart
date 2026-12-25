import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';

import 'morph_menu_layer.dart';
import 'morph_menu_motion.dart';
import 'morph_menu_page.dart';
import 'morph_menu_page_view.dart';
import 'morph_menu_placement.dart';
import 'morph_menu_route.dart';

export 'morph_menu_page.dart';
export 'morph_menu_placement.dart' show MorphMenuEdge;

class KalloMorphMenu extends StatefulWidget {
  const KalloMorphMenu({
    super.key,
    this.label,
    this.root,
    required this.builder,
    this.nested,
    this.onOpenChanged,
    this.covers = false,
    this.edge,
    this.held,
  });

  final String? label;
  final KalloMorphMenuPage? root;
  final KalloMorphMenuPage? nested;
  final ValueChanged<bool>? onOpenChanged;
  final bool covers;
  final MorphMenuEdge? edge;
  final MorphMenuHeld? held;
  final Widget Function(BuildContext context, KalloMorphMenuHandle menu)
  builder;

  @override
  State<KalloMorphMenu> createState() => _KalloMorphMenuState();
}

class _KalloMorphMenuState extends State<KalloMorphMenu> {
  final _triggerKey = GlobalKey();
  final _rootEntry = GlobalKey();
  final _nestedEntry = GlobalKey();
  late GlobalKey _tapped = _triggerKey;
  MorphMenuMotion? _motion;
  MorphMenuRoute? _route;
  KalloMorphMenuPage? _page;

  bool get _still => MediaQuery.disableAnimationsOf(context);
  bool get _isOpen => _motion?.isOpen ?? false;
  NavigatorState get _navigator => Navigator.of(context, rootNavigator: true);

  @override
  void didUpdateWidget(KalloMorphMenu oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_route != null) _redrawNextFrame();
  }

  @override
  void dispose() {
    _route?.drop();
    _route = null;
    _motion?.dispose();
    super.dispose();
  }

  void _redrawNextFrame() =>
      WidgetsBinding.instance.addPostFrameCallback((_) => _route?.redraw());

  void _toggle({KalloMorphMenuPage? page, GlobalKey? from}) =>
      _isOpen ? _navigator.pop() : _show(page, from ?? _triggerKey);

  void _show(KalloMorphMenuPage? page, GlobalKey from) {
    final motion = _motion ??= MorphMenuMotion(_navigator);
    _route?.finish();
    _page = page;
    _tapped = from;
    setState(
      () => motion.open(still: _still, onShown: () => _moveFocus(_rootEntry)),
    );
    late final MorphMenuRoute route;
    route = MorphMenuRoute(
      builder: _buildLayer,
      inner: () => motion.showsNested,
      onLeaveInner: () => _turn(false),
      onClosing: _close,
      onGone: () => _forget(route),
    );
    _route = route;
    _navigator.push(route);
    widget.onOpenChanged?.call(true);
  }

  void _close(VoidCallback done) {
    setState(
      () => _motion!.close(
        still: _still,
        settles: widget.held != null,
        onClosed: done,
      ),
    );
    _route?.redraw();
    widget.onOpenChanged?.call(false);
    _moveFocus(_tapped);
  }

  void _forget(MorphMenuRoute route) {
    if (_route != route) return;
    _route = null;
    if (!_isOpen) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _route != null) return;
      setState(_motion!.reset);
      widget.onOpenChanged?.call(false);
    });
  }

  void _turn(bool nested) {
    _motion!.turnTo(
      nested: nested,
      still: _still,
      onShown: () => _moveFocus(nested ? _nestedEntry : _rootEntry),
    );
    _route?.redraw();
  }

  void _moveFocus(GlobalKey target) {
    if (!SemanticsBinding.instance.semanticsEnabled) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      target.currentContext?.findRenderObject()?.sendSemanticsEvent(
        const FocusSemanticEvent(),
      );
    });
  }

  void _pick(KalloMorphMenuRow row) {
    if (!_isOpen) return;
    if (row.then == MorphMenuThen.close) _toggle();
    row.onPick?.call();
    if (row.then == MorphMenuThen.next) _turn(true);
  }

  Widget _buildLayer(BuildContext overlay) {
    if (!mounted) return const SizedBox.shrink();
    final motion = _motion!;
    final measured = MorphMenuRoute.measure(context);
    final held = widget.held;
    final anchor = held?.inset.inflateRect(measured) ?? measured;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          _route != null &&
          MorphMenuRoute.measure(context) != measured) {
        _route!.redraw();
      }
    });
    final nested = widget.nested;
    return MorphMenuLayer(
      label: widget.label,
      placement: MorphMenuPlacement(
        anchor: anchor,
        trigger: MorphMenuRoute.measure(_tapped.currentContext!).center,
        room: menuRoom(overlay, anchor.center),
        covers: widget.covers,
        lifts: held != null,
        edge: widget.edge,
      ),
      motion: motion,
      onDismiss: _toggle,
      held: held?.child,
      root: MorphMenuPageView(
        page: _page ?? widget.root!,
        active: motion.isOpen && !motion.showsNested,
        entryKey: _rootEntry,
        onPick: _pick,
      ),
      nested:
          nested == null
              ? null
              : MorphMenuPageView(
                page: nested,
                active: motion.isOpen && motion.showsNested,
                entryKey: _nestedEntry,
                onPick: _pick,
                onBack: () => _turn(false),
              ),
    );
  }

  @override
  Widget build(BuildContext context) => widget.builder(
    context,
    KalloMorphMenuHandle(
      triggerKey: _triggerKey,
      isOpen: _isOpen,
      toggle: _toggle,
    ),
  );
}
