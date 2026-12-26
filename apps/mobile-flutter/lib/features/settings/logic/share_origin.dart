import 'package:flutter/widgets.dart';

Rect shareOrigin(BuildContext context) {
  final box = context.findRenderObject()! as RenderBox;
  final view = View.of(context);
  final window = Offset.zero & view.physicalSize / view.devicePixelRatio;
  final row = box.localToGlobal(Offset.zero) & box.size;
  return row.overlaps(window) ? row.intersect(window) : window;
}
