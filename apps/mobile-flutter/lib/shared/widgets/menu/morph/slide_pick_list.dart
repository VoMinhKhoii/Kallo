import 'package:flutter/gestures.dart' show kPrimaryButton;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';

class SlidePickItem {
  const SlidePickItem({required this.child, this.onPick});

  final Widget child;
  final VoidCallback? onPick;
}

class SlidePickList extends StatefulWidget {
  const SlidePickList({super.key, required this.items, required this.active});

  final List<SlidePickItem> items;
  final bool active;

  @override
  State<SlidePickList> createState() => _SlidePickListState();
}

class _SlidePickListState extends State<SlidePickList>
    with TickerProviderStateMixin {
  final _listKey = GlobalKey();
  final _keys = <GlobalKey>[];
  late final _slide = AnimationController.unbounded(vsync: this, value: 1);
  late final _glow = AnimationController(
    vsync: this,
    reverseDuration: KalloMotion.instant,
  );
  Rect _from = Rect.zero;
  Rect _to = Rect.zero;
  int? _pointer;
  int? _hot;

  Rect get _highlight => Rect.lerp(_from, _to, _slide.value)!;

  @override
  void didUpdateWidget(SlidePickList oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.active) _cancel();
  }

  @override
  void dispose() {
    _slide.dispose();
    _glow.dispose();
    super.dispose();
  }

  RenderBox get _list =>
      _listKey.currentContext!.findRenderObject()! as RenderBox;

  Rect _rectOf(int index) {
    final row = _keys[index].currentContext!.findRenderObject()! as RenderBox;
    return row.localToGlobal(Offset.zero, ancestor: _list) & row.size;
  }

  int? _rowAt(Offset point) {
    for (var i = 0; i < widget.items.length; i++) {
      if (widget.items[i].onPick != null && _rectOf(i).contains(point)) {
        return i;
      }
    }
    return null;
  }

  bool _onScreen(Offset finger) {
    final view = context.findRenderObject()! as RenderBox;
    return (Offset.zero & view.size).contains(view.globalToLocal(finger));
  }

  void _follow(Offset finger) {
    final row = _onScreen(finger) ? _rowAt(_list.globalToLocal(finger)) : null;
    if (row == _hot) return;
    if (row == null) return _cool();
    HapticFeedback.selectionClick();
    final next = _rectOf(row);
    final glides = _hot != null && !MediaQuery.disableAnimationsOf(context);
    setState(() {
      _from = glides ? _highlight : next;
      _to = next;
      _hot = row;
    });
    _slide.value = glides ? 0 : 1;
    if (glides) _slide.springTo(1);
    _glow.value = 1;
  }

  void _cool() {
    _hot = null;
    _glow.reverse();
  }

  void _release(PointerUpEvent event) {
    if (event.pointer != _pointer) return;
    _follow(event.position);
    final row = _hot;
    _pointer = null;
    _cool();
    if (row != null) widget.items[row].onPick!();
  }

  void _cancel() {
    _pointer = null;
    _cool();
  }

  @override
  Widget build(BuildContext context) {
    while (_keys.length < widget.items.length) {
      _keys.add(GlobalKey());
    }
    return NotificationListener<Notification>(
      onNotification: _keepScrolling,
      child: SingleChildScrollView(
        primary: false,
        physics: const ClampingScrollPhysics(),
        padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp2),
        child: GestureDetector(
          excludeFromSemantics: true,
          onTap: _holdTheArena,
          child: _rows(),
        ),
      ),
    );
  }

  static void _holdTheArena() {}

  bool _keepScrolling(Notification notification) {
    if (notification is ScrollStartNotification) _cancel();
    return notification is ScrollNotification ||
        notification is ScrollMetricsNotification;
  }

  Widget _rows() => Listener(
    key: _listKey,
    behavior: HitTestBehavior.opaque,
    onPointerDown: (event) {
      if (_pointer != null || event.buttons != kPrimaryButton) return;
      _pointer = event.pointer;
      _follow(event.position);
    },
    onPointerMove: (event) {
      if (event.pointer == _pointer) _follow(event.position);
    },
    onPointerUp: _release,
    onPointerCancel: (event) {
      if (event.pointer == _pointer) _cancel();
    },
    child: Stack(
      children: [
        AnimatedBuilder(
          animation: _slide,
          builder:
              (_, child) => Positioned.fromRect(
                rect: _highlight.deflateSides(KalloSpacing.sp2),
                child: child!,
              ),
          child: FadeTransition(
            opacity: _glow,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: KalloColors.pressWash,
                borderRadius: BorderRadius.circular(KalloRadii.input),
              ),
            ),
          ),
        ),
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final (i, item) in widget.items.indexed)
              KeyedSubtree(key: _keys[i], child: item.child),
          ],
        ),
      ],
    ),
  );
}

extension on Rect {
  Rect deflateSides(double inset) => Rect.fromLTRB(
    left + inset,
    top,
    width > inset * 2 ? right - inset : left + inset,
    bottom,
  );
}
