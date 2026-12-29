import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear, timepiece } from '../badges.mjs';

export function devices(add) {
  add('battery', 'silhouette', () =>
    union(box(1.35, 5.35, 17.3, 13.3, 2.65), stroke('M22 10v4', 2.4))
  );
  const levels = {
    full: [0, 1, 3],
    medium: [0, 2],
    low: [1],
    plus: [0, 3],
    charging: [0],
  };
  for (const [name, indices] of Object.entries(levels)) {
    add('battery-' + name, 'cutout', (p) =>
      cut(
        add.base('battery'),
        stroke(
          indices.map((i) => p[i]),
          2.1
        )
      )
    );
  }
  add('battery-warning', 'cutout', () =>
    cut(add.base('battery'), stroke('M10 8.2v4.05', 2.15), oval(10, 15.8, 1.18))
  );
  add('monitor-check', 'cutout', ([check]) =>
    cut(add.base('monitor'), stroke(check, 2.25))
  );
  add.group('monitor', 'down up pause x', 'cutout', ([a, b]) =>
    cut(add.base('monitor'), stroke([a, b], 2.15))
  );
  add('monitor-play monitor-cloud', 'cutout', ([symbol]) =>
    cut(add.base('monitor'), solid(symbol, 0.62))
  );
  add('monitor-stop', 'cutout', (p) =>
    cut(add.base('monitor'), solid(p[3], 0.3))
  );
  add('monitor-dot', 'layered', () =>
    layer(add.base('monitor'), oval(19, 6, 3.8))
  );
  add('monitor-cog', 'layered', () => layer(add.base('monitor'), gear(18, 6)));
  add('monitor-pc', 'layered', (p) =>
    layer(
      union(box(1.35, 4.35, 12, 11.3, 2.65), stroke([p[1], p[5]], 2.3)),
      cut(solid(p[6]), stroke(p.slice(2, 5), 1.85))
    )
  );
  add('monitor-smartphone', 'layered', (p) =>
    layer(
      union(box(1.35, 3.35, 17.3, 12.3, 2.65), stroke(p.slice(1, 3), 2.45)),
      solid(p[3])
    )
  );
  add('monitor-speaker', 'layered', ([foot, light, speaker, , cone]) =>
    layer(
      union(box(1.35, 5.35, 12, 11.3, 2.65), stroke([foot, 'M8 16v4'], 2.4)),
      cut(solid(speaker), stroke(light, 2.6), solid(cone, 1.35))
    )
  );
  add('screen-share screen-share-off', 'layered', (p) =>
    layer(add.base('monitor'), stroke(p.slice(3), 2.25))
  );
  add('watch', 'layered', ([hands, top, bottom]) =>
    layer(solid([top, bottom]), timepiece(12, 12, 6.85, hands), 1.3)
  );
  add('laptop', 'cutout', ([outer]) =>
    cut(solid(outer), stroke('M3.1 16H20.9', 1.85))
  );
  add('laptop-minimal', 'silhouette', ([screen, foot]) =>
    union(solid(screen), stroke(foot, 2.5))
  );
  add('laptop-minimal-check', 'cutout', ([, check]) =>
    cut(add.base('laptop-minimal'), stroke(check, 2.2))
  );
  add('computer', 'cutout', ([drive, button, mark, tower, screen]) =>
    layer(
      cut(solid(screen), stroke(mark, 2.25)),
      cut(solid(tower), stroke([drive, button], 2.22))
    )
  );
  add('tv tv-minimal', 'layered', ([stand, screen]) =>
    union(solid(screen), stroke(stand, 2.35))
  );
  add('tv-minimal-play', 'cutout', ([symbol]) =>
    cut(add.base('tv-minimal'), solid(symbol))
  );
  add(
    'mouse tablet smartphone smartphone-charging',
    'cutout',
    ([body, detail]) => cut(solid(body), stroke(detail, 2.45))
  );
  add('mouse-left mouse-right', 'layered', ([, , button]) =>
    layer(add.base('mouse'), solid(button, 0.9))
  );
  add('mouse-pointer', 'silhouette', ([tail, pointer]) =>
    union(solid(pointer), stroke(tail, 2.7))
  );
  add('mouse-pointer-ban', 'layered', ([pointer, ring, line]) =>
    layer(solid(pointer), stroke([ring, line], 2.5))
  );
  add('server', 'cutout', ([a, b, c, d]) =>
    cut(solid([a, b]), stroke([c, d], 2.6))
  );
  add('server-cog', 'layered', () => layer(add.base('server'), gear(12, 12)));
  add.overlay('server', { crash: [4], plus: [1, 2] });
  add('server-nas', 'cutout', (p) =>
    cut(solid(p[5]), stroke(p.slice(0, 5), 2.06))
  );
  add(
    'smartphone-nfc volume-1 volume-2 volume-x',
    'layered',
    ([body, ...waves]) => union(solid(body, 0.75), stroke(waves, 2.4))
  );
  add('tablet-smartphone', 'layered', ([phone, , button]) =>
    layer(
      box(4.35, 1.35, 17.3, 21.3, 2.6),
      cut(solid(phone), stroke(button, 2.35))
    )
  );
  const wifi = () => cut(add.base('wifi'), box(9.8, 18.23, 4.4, 5));
  add('wifi-lock', 'layered', (p) =>
    layer(wifi(), union(stroke(p[1], 2), solid(p[4])))
  );
  add('wifi-pen', 'layered', ([, pen]) => layer(wifi(), solid(pen)));
  add('wifi-cog', 'layered', () => layer(wifi(), gear(18, 18)));
  add('wifi-sync', 'stroke', (p) => stroke(p, 2.25));
  add('radio', 'layered', (p) =>
    union(solid(p[4], 0.87), stroke(p.slice(0, 4), 2.35))
  );
  add('radio-tower', 'layered', ([left, a, signal, ...lines]) =>
    union(solid(signal, 0.85), stroke([left, a, ...lines], 2.3))
  );
  add('radio-receiver', 'cutout', ([a, b, unit, light]) =>
    cut(union(solid(unit), stroke([a, b], 2.55)), stroke(light, 2.5))
  );
  add('webcam', 'cutout', ([head, lens, ...base]) =>
    cut(union(solid(head), stroke(base, 2.6)), solid(lens, 0.25))
  );
  add('video', 'redrawn', () =>
    union(
      box(1.35, 5.35, 14.4, 13.3, 2.65),
      'M17.5 9.2L21.1 6.65Q22.8 5.45 22.8 7.65V16.35Q22.8 18.55 21.1 17.35L17.5 14.8Z'
    )
  );
}
