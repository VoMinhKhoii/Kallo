import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Shows the first of [children] whose natural width fits the width on offer,
/// and the last one when none does. The others are neither laid out nor
/// painted.
///
/// For a short line with a few hand-set arrangements (one line, two lines
/// broken here, two lines broken there). It picks in layout from the
/// children's intrinsic widths, not in a `LayoutBuilder`, so it can sit where
/// a parent asks for intrinsic sizes (a `SliverFillRemaining`).
class FirstFit extends MultiChildRenderObjectWidget {
  const FirstFit({super.key, required super.children});

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderFirstFit();
}

class _FitParentData extends ContainerBoxParentData<RenderBox> {}

class _RenderFirstFit extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _FitParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _FitParentData> {
  RenderBox? _shown;

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _FitParentData) {
      child.parentData = _FitParentData();
    }
  }

  RenderBox _pick(double maxWidth) {
    var child = firstChild!;
    for (;;) {
      final next = childAfter(child);
      if (next == null ||
          child.getMaxIntrinsicWidth(double.infinity) <= maxWidth) {
        return child;
      }
      child = next;
    }
  }

  @override
  double computeMinIntrinsicWidth(double height) =>
      lastChild!.getMinIntrinsicWidth(height);

  @override
  double computeMaxIntrinsicWidth(double height) =>
      firstChild!.getMaxIntrinsicWidth(height);

  @override
  double computeMinIntrinsicHeight(double width) =>
      _pick(width).getMinIntrinsicHeight(width);

  @override
  double computeMaxIntrinsicHeight(double width) =>
      _pick(width).getMaxIntrinsicHeight(width);

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _pick(constraints.maxWidth).getDryLayout(constraints);

  @override
  void performLayout() {
    final shown = _shown = _pick(constraints.maxWidth);
    shown.layout(constraints, parentUsesSize: true);
    size = shown.size;
  }

  @override
  void paint(PaintingContext context, Offset offset) =>
      context.paintChild(_shown!, offset);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      _shown!.hitTest(result, position: position);

  @override
  void visitChildrenForSemantics(RenderObjectVisitor visitor) =>
      visitor(_shown!);
}
