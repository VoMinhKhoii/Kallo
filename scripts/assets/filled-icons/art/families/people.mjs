import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear, keyBadge } from '../badges.mjs';

function person(x, round = false) {
  if (round)
    return union(
      oval(x, 7.55, 5.55),
      `M${x - 8.65} 21.7a8.65 6.8 0 0 1 17.3 0Z`
    );
  return union(
    oval(x, 7, 4.8),
    `M${x - 7.8} 21.8V19a4.8 4.8 0 0 1 4.8-4.8h6a4.8 4.8 0 0 1 4.8 4.8v2.8Z`
  );
}

export function people(add) {
  add('user-round', 'redrawn', () => person(12, true));
  add('user-group user-round-group', 'redrawn', (_, { name }) => {
    const round = name.includes('round');
    const shoulders = (x, y, w, h) =>
      round
        ? `M${x - w} ${y}a${w} ${h} 0 0 1 ${w * 2} 0Z`
        : box(x - w, y - h, w * 2, h, 1.8);
    return layer(
      union(
        oval(5.3, 4.55, 2.95),
        oval(18.7, 4.55, 2.95),
        shoulders(5.3, 13.65, 4.05, 4.5),
        shoulders(18.7, 13.65, 4.05, 4.5)
      ),
      union(oval(12, 11.8, 3.55), shoulders(12, 22, 5.9, 5.05))
    );
  });
  add('user-check user-minus user-x', 'layered', (p, { name }) =>
    union(person(9), stroke(name === 'user-check' ? p[0] : p.slice(2), 2.45))
  );
  add('user-shield', 'layered', (p) => layer(person(9), solid(p[1])));
  add('user-lock', 'layered', (p) =>
    layer(person(9), union(stroke(p[0], 2.05), solid(p[3], 0.8)))
  );
  for (const prefix of ['user', 'user-round']) {
    const base = () => person(9.55, prefix === 'user-round');
    add(prefix + '-pen', 'layered', (p) => layer(base(), solid(p[1])));
    add(prefix + '-key', 'layered', () =>
      keyBadge(base(), prefix === 'user' ? 20 : 19, 19)
    );
    add(prefix + '-cog', 'layered', () =>
      layer(base(), gear(18, prefix === 'user' ? 15 : 18))
    );
    add(prefix + '-search', 'layered', (p) =>
      union(
        cut(
          base(),
          oval(prefix === 'user' ? 17 : 18, prefix === 'user' ? 17 : 18, 5.65)
        ),
        stroke(p.slice(2), 2.3)
      )
    );
    add(prefix + '-star', 'layered', (p) => layer(base(), solid(p[0], 0.45)));
  }
  add(
    'user-round-minus user-round-plus user-round-check user-round-x user-round-arrow-left',
    'layered',
    (p, { name }) =>
      layer(
        person(9.4, true),
        stroke(
          name.endsWith('x') || name.endsWith('left')
            ? [p[0], p[2]]
            : p.slice(2),
          2.35
        )
      )
  );
  add('contact contact-round', 'layered', (_, { name }) =>
    layer(
      add.base(name === 'contact' ? 'square-user' : 'square-user-round'),
      stroke(['M7.05 2v1.98', 'M16.95 2v1.98'], 2.52),
      1.34
    )
  );
  add.group(
    'face',
    'angry expressionless neutral slightly-frowning slightly-smiling',
    'cutout',
    (p) => cut(oval(12, 12, 10.65), stroke(p.slice(0, -1), 2.1))
  );
  add('face-grinning', 'cutout', ([a, smile, b]) =>
    cut(oval(12, 12, 10.65), stroke([a, b], 2.15), solid(smile, 0.4))
  );
  add.overlay('face-slightly-smiling', { plus: [2, 4] });
  add('baby', 'redrawn', ([a, b, , c]) =>
    cut(
      union(oval(12, 12, 9.65), oval(3.5, 12, 2.35), oval(20.5, 12, 2.35)),
      stroke([a, b, c], 2.2),
      stroke('M12 2Q16 2.6 15.5 5.8Q15 8.4 12.65 7.3', 1.9)
    )
  );
  const shield = () => add.base('shield');
  add.group(
    'shield',
    'alert ban ellipsis half minus plus question-mark x',
    'cutout',
    ([, ...lines], { name }) =>
      cut(shield(), stroke(lines, name === 'shield-ellipsis' ? 2.6 : 2.1))
  );
  add('shield-keyhole', 'cutout', ([slot, , hole]) =>
    cut(shield(), solid(hole, 0.65), stroke(slot, 2.2))
  );
  add('shield-user', 'cutout', () =>
    cut(shield(), oval(12, 9.15, 3.35), oval(12, 19.85, 5.5, 5.5))
  );
  add('shield-cog', 'cutout', () => cut(shield(), gear(12, 11.7)));
  add('shield-cog-corner', 'layered', () =>
    layer(shield(), gear(17.75, 17.75))
  );
  add('shield-lock', 'layered', ([, handle, body]) =>
    layer(shield(), union(stroke(handle, 2.05), solid(body, 0.85)))
  );
  add('shield-house map-pin-house', 'layered', ([home], { name }) =>
    layer(
      add.base(name === 'shield-house' ? 'shield' : 'map-pin'),
      cut(solid(home), stroke('M18 19V23', 1.95))
    )
  );
  add.group(
    'map-pin',
    'check-inside minus-inside plus-inside x-inside',
    'cutout',
    ([pin, ...marks]) => cut(solid(pin), stroke(marks, 2.15))
  );
  add.overlay('map-pin', { check: [2], minus: [2], plus: [2, 3], x: [2, 3] });
  add('map-pin-pen', 'layered', (p) => layer(add.base('map-pin'), solid(p[1])));
  add('map-pin-search', 'layered', (p) =>
    union(
      cut(add.base('map-pin'), oval(18, 18, 5.7)),
      stroke([p[1], p[3]], 2.3)
    )
  );
  add('map-pinned', 'layered', ([pin, , hole]) =>
    layer(
      solid('M3.5 15H20.5L22 21Q22.25 22 21 22H3Q1.75 22 2 21Z'),
      cut(solid(pin), solid(hole, 0.45))
    )
  );
}
