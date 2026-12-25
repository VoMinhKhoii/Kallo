import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';

import 'morph_menu_layer.dart';
import 'morph_menu_motion.dart';
import 'morph_menu_overlay.dart';
import 'morph_menu_page.dart';
import 'morph_menu_page_view.dart';
import 'morph_menu_placement.dart';

export 'morph_menu_page.dart';
export 'morph_menu_placement.dart' show MorphMenuEdge;

class KalloMorphMenuHandle {
  const KalloMorphMenuHandle({
    required this.triggerKey,
    required this.isOpen,
    required this.toggle,
  });

  final Key triggerKey;
  final bool isOpen;
  final VoidCallback toggle;
}

class KalloMorphMenu extends StatefulWidget {
  const KalloMorphMenu({
    super.key,
    this.label,
    required this.root,
    required this.builder,
    this.nested,
    this.onOpenChanged,
    this.covers = false,
    this.edge,
    this.held,
    this.heldInset = EdgeInsets.zero,
  });

  final String? label;
  final KalloMorphMenuPage root;
  final KalloMorphMenuPage? nested;
  final ValueChanged<bool>? onOpenChanged;
  final bool covers;
  final MorphMenuEdge? edge;
  final Widget? held;
  final EdgeInsets heldInset;
  final Widget Function(BuildContext context, KalloMorphMenuHandle menu)
  builder;

  @override
  State<KalloMorphMenu> createState() => _KalloMorphMenuState();
}

class _KalloMorphMenuState extends State<KalloMorphMenu>
    with TickerProviderStateMixin {
  final _triggerKey = GlobalKey();
  final _rootEntry = GlobalKey();
  final _nestedEntry = GlobalKey();
  late final _motion = MorphMenuMotion(this);
  final _overlay = MorphMenuOverlay();

  bool get _still => MediaQuery.disableAnimationsOf(context);

  @override
  void didUpdateWidget(KalloMorphMenu oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (_overlay.isShown) _overlay.redrawNextFrame();
  }

  @override
  void dispose() {
    _overlay.hide();
    _motion.dispose();
    super.dispose();
  }

  void _change(VoidCallback change) {
    setState(change);
    _overlay.redraw();
  }

  void _toggle() => _motion.isOpen ? _close() : _show();

  void _show() {
    _change(
      () => _motion.open(still: _still, onShown: () => _moveFocus(_rootEntry)),
    );
    _overlay.show(context, _buildLayer);
    widget.onOpenChanged?.call(true);
  }

  void _close() {
    if (!_motion.isOpen) return;
    _change(
      () => _motion.close(
        still: _still,
        settles: widget.held != null,
        onClosed: _overlay.hide,
      ),
    );
    widget.onOpenChanged?.call(false);
    _moveFocus(_triggerKey);
  }

  void _turn(bool nested) {
    _change(
      () => _motion.turnTo(
        nested: nested,
        still: _still,
        onShown: () => _moveFocus(nested ? _nestedEntry : _rootEntry),
      ),
    );
  }

  Rect _measure(BuildContext target) {
    final box = target.findRenderObject()! as RenderBox;
    final overlay =
        Overlay.of(context, rootOverlay: true).context.findRenderObject();
    return MatrixUtils.transformRect(
      box.getTransformTo(overlay),
      Offset.zero & box.size,
    );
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
    if (!_motion.isOpen) return;
    if (row.then == MorphMenuThen.close) _close();
    row.onPick?.call();
    if (row.then == MorphMenuThen.next) _turn(true);
  }

  Widget _buildLayer(BuildContext overlay) {
    if (!mounted) return const SizedBox.shrink();
    final measured = _measure(context);
    final anchor = widget.heldInset.inflateRect(measured);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _overlay.isShown && _measure(context) != measured) {
        _overlay.redraw();
      }
    });
    final nested = widget.nested;
    return MorphMenuLayer(
      label: widget.label,
      placement: MorphMenuPlacement(
        anchor: anchor,
        trigger: _measure(_triggerKey.currentContext!).center,
        room: menuRoom(overlay, anchor.center),
        covers: widget.covers,
        lifts: widget.held != null,
        edge: widget.edge,
      ),
      motion: _motion,
      onDismiss: _close,
      held: widget.held,
      root: MorphMenuPageView(
        page: widget.root,
        active: _motion.isOpen && !_motion.showsNested,
        entryKey: _rootEntry,
        onPick: _pick,
      ),
      nested:
          nested == null
              ? null
              : MorphMenuPageView(
                page: nested,
                active: _motion.isOpen && _motion.showsNested,
                entryKey: _nestedEntry,
                onPick: _pick,
                onBack: () => _turn(false),
              ),
    );
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: !_motion.isOpen,
    onPopInvokedWithResult: (didPop, _) {
      if (didPop) return;
      _motion.showsNested ? _turn(false) : _close();
    },
    child: widget.builder(
      context,
      KalloMorphMenuHandle(
        triggerKey: _triggerKey,
        isOpen: _motion.isOpen,
        toggle: _toggle,
      ),
    ),
  );
}
