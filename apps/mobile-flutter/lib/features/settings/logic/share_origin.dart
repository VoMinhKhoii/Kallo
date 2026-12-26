import 'package:flutter/widgets.dart';

Rect Function() shareOrigin(BuildContext context) {
  final box = context.findRenderObject()! as RenderBox;
  final view = View.of(context);
  final tapped = box.localToGlobal(Offset.zero) & box.size;
  return () {
    final window = Offset.zero & view.physicalSize / view.devicePixelRatio;
    return tapped.overlaps(window) ? tapped.intersect(window) : window;
  };
}
