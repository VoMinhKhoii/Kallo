import {
  box,
  cut,
  layer,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function hardware(add) {
  add('ad', 'cutout', ([a, b, d, body]) =>
    cut(solid(body), stroke([a, b, d], 1.94))
  );
  add('air-vent', 'cutout', ([a, body, vent, b]) =>
    cut(union(solid(body), stroke([a, b], 2.3)), stroke(vent, 2.08))
  );
  add('alarm-smoke', 'layered', ([a, b, rim, body, c]) =>
    union(layer(solid(rim), solid(body)), stroke([a, b, c], 2.32))
  );
  add('bot', 'cutout', ([antenna, face, l, r, a, b]) =>
    cut(union(solid(face), stroke([antenna, l, r], 2.52)), stroke([a, b], 2.52))
  );
  add('bot-message-square', 'cutout', ([antenna, a, l, r, face, b]) =>
    cut(union(solid(face), stroke([antenna, l, r], 2.52)), stroke([a, b], 2.52))
  );
  add('bug-play', 'layered', ([, play]) =>
    layer(cut(add.base('bug'), box(15, 16, 9, 8)), solid(play))
  );
  add('cable', 'layered', ([l, a, wire, b, c, r, d]) =>
    union(solid([l, r]), stroke([a, b, c, d], 2.07), stroke(wire, 2.32))
  );
  add(
    'calculator fan inspection-panel pc-case touchpad',
    'cutout',
    ([body, ...marks]) => cut(solid(body), stroke(marks, 2.29))
  );
  add('card-sim', 'cutout', ([v, card, h, pad]) =>
    cut(solid(card), stroke([pad, h, v], 1.72))
  );
  add('cctv', 'layered', ([lens, camera, mount, base, button]) =>
    layer(
      union(solid(lens), stroke([mount, base], 2.38)),
      cut(solid(camera), stroke(button, 2.52)),
      1.37
    )
  );
  add('circuit-board', 'cutout', ([board, a, left, b, right]) =>
    cut(solid(board), stroke([a, b], 1.92), solid([left, right], 0.47))
  );
  add('cpu', 'cutout', (p) =>
    cut(union(solid(p[12]), stroke(p.slice(0, 12), 2.32)), solid(p[13], 0.22))
  );
  add('dock', 'cutout', ([a, body, b]) =>
    cut(solid(body), stroke([a, b], 2.06))
  );
  add('drone', 'layered', (p) =>
    union(solid(p[8]), stroke(p.slice(0, 4), 2.58), stroke(p.slice(4, 8), 2.25))
  );
  add('ethernet-port', 'cutout', ([a, b, c, body, d]) =>
    cut(solid(body), stroke([a, b, c, d], 2.08))
  );
  add('gpu', 'cutout', ([card, edge, tab, a, b]) =>
    cut(
      union(layer(solid(tab), solid(card), 1.44), stroke(edge, 2.3)),
      solid([a, b], 0.67)
    )
  );
  add('hard-drive', 'cutout', ([b, body, split, a]) =>
    cut(solid(body), stroke([a, b, split], 2.04))
  );
  add(
    'hard-drive-download hard-drive-upload',
    'cutout',
    ([a, b, drive, c, d]) =>
      union(stroke([a, b], 2.48), cut(solid(drive), stroke([c, d], 2.28)))
  );
  add('hdmi-port', 'cutout', ([socket, line]) =>
    cut(solid(socket), stroke(line, 2.03))
  );
  add('memory-stick', 'cutout', (p) =>
    cut(
      union(solid(p[10]), stroke([p[1], p[3], p[5], p[7], p[9]], 2.08)),
      stroke([p[0], p[2], p[4], p[6], p[8]], 1.93)
    )
  );
  add('microchip', 'cutout', (p) =>
    cut(
      union(solid(p[9]), stroke(p.slice(3, 9), 2.38)),
      stroke(p.slice(0, 3), 2.04)
    )
  );
  add('midi-port', 'cutout', (p) =>
    cut(solid(p[6]), stroke(p.slice(0, 6), 2.32))
  );
  add('plug', 'layered', ([wire, l, body, r]) =>
    union(solid(body), stroke([l, r, wire], 2.63))
  );
  add('plug-2', 'layered', (p) =>
    union(solid(p[4]), stroke(p.slice(0, 4), 2.63))
  );
  add('plug-zap', 'layered', ([head, ...lines]) =>
    union(solid(head), stroke(lines, 2.43))
  );
  add('printer', 'layered', ([drum, input, paper]) =>
    layer(layer(solid(input), solid(drum)), solid(paper))
  );
  add.overlay('printer', { check: [1], x: [1, 2] });
  add('printer-3d', 'layered', ([tip, r, piece, base, frame, l, head]) =>
    union(solid([piece, head]), stroke([tip, l, r, base, frame], 2.27))
  );
  add('robot-arm', 'redrawn', ([, top, bottom, stand, , joint]) =>
    union(
      solid('M5 21V7H7L12 21Z'),
      solid(joint, 1),
      stroke([top, bottom, stand], 2.5)
    )
  );
  add('robot-vacuum', 'cutout', ([bar, dot, arc, a, b, c, d, body]) =>
    cut(
      union(solid(body), stroke([a, b, c, d], 2.25)),
      stroke([bar, dot, arc], 2.16)
    )
  );
  add('router', 'cutout', ([body, a, b, ...signal]) =>
    cut(union(solid(body), stroke(signal, 2.33)), stroke([a, b], 2.38))
  );
  add('satellite', 'layered', ([left, stem, right, signal, body]) =>
    union(
      layer(solid([left, right]), solid(body), 1.36),
      stroke([stem, signal], 2.4)
    )
  );
  add('satellite-dish', 'layered', ([a, dish, b, c]) =>
    union(solid(dish), stroke([a, b, c], 2.5))
  );
  add('solar-panel', 'redrawn', ([a, v, , b, panel, , c]) =>
    union(
      solid('M3 2H7A4 4 0 0 1 3 6Z'),
      stroke([a, b, c, 'M18 15L21.2 22'], 2.33),
      cut(solid(panel), stroke([v, 'M5 18H20'], 1.75))
    )
  );
  add('unplug', 'layered', ([a, b, l, c, d, r]) =>
    union(solid([l, r]), stroke([a, b, c, d], 2.38))
  );
  add('usb-c-port', 'cutout', ([line, socket]) =>
    cut(solid(socket), stroke(line, 2.17))
  );
  add('vibrate', 'layered', ([a, b, phone]) =>
    union(solid(phone), stroke([a, b], 2.54))
  );
}
