import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/morph_menu_placement.dart';

const _room = Rect.fromLTRB(8, 59, 382, 802);
const _keyboardRoom = Rect.fromLTRB(8, 59, 382, 496);
const _menu = Size(240, 120);

MorphMenuPlacement _place(
  Rect anchor, {
  Rect room = _room,
  bool covers = false,
  bool lifts = false,
  MorphMenuEdge? edge,
}) => MorphMenuPlacement(
  anchor: anchor,
  trigger: anchor.center,
  room: room,
  covers: covers,
  lifts: lifts,
  edge: edge,
);

Rect _menuRect(MorphMenuPlacement placement, [Size menu = _menu]) =>
    placement.resolve(menu).menu & menu;

bool _inside(Rect room, Rect rect) =>
    rect.left >= room.left - 0.01 &&
    rect.right <= room.right + 0.01 &&
    rect.top >= room.top - 0.01 &&
    rect.bottom <= room.bottom + 0.01;

void main() {
  group('a dropdown', () {
    test('hangs under its button from the edge the button is near', () {
      const right = Rect.fromLTWH(300, 100, 78, 44);
      const left = Rect.fromLTWH(12, 100, 78, 44);
      expect(_menuRect(_place(right)).topRight, const Offset(378, 148));
      expect(_menuRect(_place(left)).topLeft, const Offset(12, 148));
    });

    test('takes the edge it is told to on a full-width row', () {
      const row = Rect.fromLTWH(20, 100, 350, 64);
      expect(_menuRect(_place(row)).right, row.right);
      expect(_menuRect(_place(row, edge: MorphMenuEdge.left)).left, row.left);
    });

    test('opens upward when the keyboard takes the room below', () {
      const button = Rect.fromLTWH(300, 400, 78, 44);
      expect(_menuRect(_place(button)).top, 448);
      final up = _menuRect(_place(button, room: _keyboardRoom));
      expect(up.bottom, 396);
    });

    test('grows out of the middle of the button on every side', () {
      for (final anchor in const [
        Rect.fromLTWH(300, 100, 78, 44),
        Rect.fromLTWH(12, 100, 78, 44),
        Rect.fromLTWH(300, 740, 78, 44),
        Rect.fromLTWH(12, 740, 78, 44),
      ]) {
        expect(_place(anchor).resolve(_menu).mouth, anchor.center);
      }
    });

    test('never leaves the room, wherever the button is', () {
      const tall = Size(300, 360);
      const wide = Size(374, 120);
      for (final room in [_room, _keyboardRoom]) {
        for (var x = -20.0; x <= 390; x += 35) {
          for (var y = 0.0; y <= 844; y += 42) {
            final placement = _place(Rect.fromLTWH(x, y, 44, 44), room: room);
            for (final menu in [_menu, tall, wide]) {
              expect(
                _inside(room, _menuRect(placement, menu)),
                isTrue,
                reason: '$menu from ($x, $y) in $room',
              );
            }
          }
        }
      }
    });

    test('is capped at the room it has', () {
      final limits = _place(const Rect.fromLTWH(300, 100, 78, 44)).limits;
      expect(limits.maxWidth, _room.width);
      expect(limits.maxHeight, _room.height);
    });
  });

  test('the composer menu covers its card from the bottom left corner', () {
    const card = Rect.fromLTWH(12, 740, 366, 52);
    final placement = _place(card, covers: true);
    expect(_menuRect(placement).bottomLeft, const Offset(8, 796));
    expect(placement.limits.maxWidth, 374);
    expect(placement.limits.maxHeight, 796 - 59);
  });

  group('a held item', () {
    test('lifts in place and hangs the menu off its corner', () {
      const bubble = Rect.fromLTWH(100, 100, 240, 40);
      final spot = _place(bubble, lifts: true).resolve(_menu);
      expect(spot.item.right, closeTo(bubble.right, 0.01));
      expect(spot.item.center.dy, closeTo(bubble.center.dy, 0.01));
      expect(spot.item.width, closeTo(240 * 1.05, 0.01));
      expect(spot.menu.dx + _menu.width, closeTo(bubble.right, 0.01));
      expect(spot.menu.dy, closeTo(spot.item.bottom + 8, 0.01));
      expect(spot.mouth, spot.item.bottomRight);
    });

    test('grows upward from the top corner when it is near the bottom', () {
      const bubble = Rect.fromLTWH(100, 730, 240, 40);
      final spot = _place(bubble, lifts: true).resolve(_menu);
      expect(spot.menu.dy + _menu.height, closeTo(spot.item.top - 8, 0.01));
      expect(spot.mouth, spot.item.topRight);
    });

    test('keeps room for itself in a pane too short for the menu', () {
      const room = Rect.fromLTRB(8, 507, 661, 607);
      const reply = Rect.fromLTWH(40, 540, 500, 60);
      final placement = _place(reply, room: room, lifts: true);
      final menu = Size(200, placement.limits.constrainHeight(120));
      final spot = placement.resolve(menu);
      expect(spot.item.height, greaterThan(40));
      expect(_inside(room, spot.item), isTrue);
      expect(_inside(room, spot.menu & menu), isTrue);
    });

    test('grown to fill the room sits inside it on every phone width', () {
      for (var width = 320.0; width <= 480; width += 1 / 2.625) {
        final room = Rect.fromLTRB(8, 59, width - 8, 802);
        final post = Rect.fromLTRB(16, 200, width - 16, 400);
        final item = _place(post, room: room, lifts: true).resolve(_menu).item;
        expect(_inside(room, item), isTrue, reason: '$width: $item');
      }
    });

    test('wider than the room keeps its own margins', () {
      const card = Rect.fromLTWH(4, 200, 382, 100);
      final item = _place(card, lifts: true).resolve(_menu).item;
      expect(item.left, 4);
      expect(item.right, 386);
    });

    for (final (name, room, anchor) in [
      (
        'half under the keyboard',
        _keyboardRoom,
        const Rect.fromLTWH(16, 340, 358, 300),
      ),
      ('taller than the screen', _room, const Rect.fromLTWH(16, 20, 358, 1000)),
      (
        'flush against the keyboard',
        _keyboardRoom,
        const Rect.fromLTWH(16, 76, 358, 332),
      ),
      (
        'far taller than the screen',
        _keyboardRoom,
        const Rect.fromLTWH(16, 100, 358, 2000),
      ),
    ]) {
      test('$name shows whole beside its menu', () {
        final spot = _place(anchor, room: room, lifts: true).resolve(_menu);
        final menu = spot.menu & _menu;
        expect(_inside(room, spot.item), isTrue);
        expect(_inside(room, menu), isTrue);
        expect(spot.item.overlaps(menu.deflate(0.5)), isFalse);
        expect(
          spot.item.width / spot.item.height,
          closeTo(anchor.width / anchor.height, 0.001),
        );
      });
    }
  });
}
