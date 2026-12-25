import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

class MorphBox extends MultiChildRenderObjectWidget {
  const MorphBox({super.key, required this.t, required super.children});

  final double t;

  @override
  RenderMorphBox createRenderObject(BuildContext context) => RenderMorphBox(t);

  @override
  void updateRenderObject(BuildContext context, RenderMorphBox renderObject) =>
      renderObject.t = t;
}

class _MorphParentData extends ContainerBoxParentData<RenderBox> {}

class RenderMorphBox extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _MorphParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _MorphParentData> {
  RenderMorphBox(this._t);

  double _t;
  set t(double value) {
    if (value == _t) return;
    _t = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _MorphParentData) {
      child.parentData = _MorphParentData();
    }
  }

  @override
  void performLayout() {
    final loose = constraints.loosen();
    for (var child = firstChild; child != null; child = childAfter(child)) {
      child.layout(loose, parentUsesSize: true);
    }
    size = constraints.constrain(
      Size.lerp(firstChild!.size, lastChild!.size, _t.clamp(0, 1))!,
    );
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);

  @override
  void paint(PaintingContext context, Offset offset) =>
      defaultPaint(context, offset);
}
