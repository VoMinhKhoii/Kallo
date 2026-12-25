import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';

import 'morph_menu_layer.dart';
import 'morph_menu_motion.dart';
import 'morph_menu_page.dart';
import 'morph_menu_page_view.dart';

export 'morph_menu_page.dart';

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
    required this.label,
    required this.mouth,
    required this.root,
    required this.builder,
    this.nested,
    this.onOpenChanged,
  });

  final String label;
  final Offset mouth;
  final KalloMorphMenuPage root;
  final KalloMorphMenuPage? nested;
  final ValueChanged<bool>? onOpenChanged;
  final Widget Function(BuildContext context, KalloMorphMenuHandle menu)
  builder;

  @override
  State<KalloMorphMenu> createState() => _KalloMorphMenuState();
}

class _KalloMorphMenuState extends State<KalloMorphMenu>
    with TickerProviderStateMixin {
  static const double _nestedMinWidth = 268;

  final _portal = OverlayPortalController();
  final _triggerKey = GlobalKey();
  final _rootEntry = GlobalKey();
  final _nestedEntry = GlobalKey();
  late final _motion = MorphMenuMotion(this);
  bool _open = false;
  bool _nested = false;

  bool get _still => MediaQuery.disableAnimationsOf(context);

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  void _toggle() => _open ? _close() : _show();

  void _show() {
    setState(() {
      _open = true;
      _nested = false;
    });
    _portal.show();
    _motion.open(still: _still, onShown: () => _moveFocus(_rootEntry));
    widget.onOpenChanged?.call(true);
  }

  void _close() {
    if (!_open) return;
    setState(() => _open = false);
    _motion.close(
      still: _still,
      onClosed: () {
        if (mounted && !_open) _portal.hide();
      },
    );
    widget.onOpenChanged?.call(false);
    _moveFocus(_triggerKey);
  }

  void _turn(bool nested) {
    setState(() => _nested = nested);
    _motion.turnTo(
      nested: nested,
      still: _still,
      onShown: () => _moveFocus(nested ? _nestedEntry : _rootEntry),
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
    if (!_open) return;
    if (row.then == MorphMenuThen.close) _close();
    row.onPick();
    if (row.then == MorphMenuThen.next) _turn(true);
  }

  @override
  Widget build(BuildContext context) {
    final nested = widget.nested;
    return PopScope(
      canPop: !_open,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) return;
        _nested ? _turn(false) : _close();
      },
      child: BlockSemantics(
        blocking: _open,
        child: OverlayPortal.overlayChildLayoutBuilder(
          controller: _portal,
          overlayChildBuilder:
              (context, info) => MorphMenuLayer(
                label: widget.label,
                anchor:
                    MatrixUtils.transformPoint(
                      info.childPaintTransform,
                      Offset.zero,
                    ) &
                    info.childSize,
                overlaySize: info.overlaySize,
                mouth: widget.mouth,
                motion: _motion,
                open: _open,
                showsNested: _nested,
                onDismiss: _close,
                root: MorphMenuPageView(
                  page: widget.root,
                  active: _open && !_nested,
                  entryKey: _rootEntry,
                  onPick: _pick,
                ),
                nested:
                    nested == null
                        ? null
                        : MorphMenuPageView(
                          page: nested,
                          active: _open && _nested,
                          entryKey: _nestedEntry,
                          minWidth: _nestedMinWidth,
                          onPick: _pick,
                          onBack: () => _turn(false),
                        ),
              ),
          child: ExcludeSemantics(
            excluding: _open,
            child: widget.builder(
              context,
              KalloMorphMenuHandle(
                triggerKey: _triggerKey,
                isOpen: _open,
                toggle: _toggle,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
