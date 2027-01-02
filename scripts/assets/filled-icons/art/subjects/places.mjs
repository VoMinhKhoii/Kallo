import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear } from '../badges.mjs';

function doorway(door) {
  return solid(door, 0.93);
}

function facade(p, height = 3) {
  const [a, b, door, wings] = p;
  return layer(
    solid(wings),
    cut(
      box(5.65, height, 12.7, 21.65 - height, 1.76),
      stroke([a, b], 1.98),
      doorway(door)
    ),
    1.38
  );
}

export function places(add) {
  add('birdhouse', 'redrawn', () =>
    cut(
      union(
        solid('M5 7L12 2L19 7L17 18H7Z'),
        stroke(['M3 8L12 2L21 8', 'M4 18H20', 'M12 18V22'], 2.25)
      ),
      oval(12, 10.25, 2.55)
    )
  );
  add('brick-wall', 'cutout', ([wall, ...lines]) =>
    cut(solid(wall), stroke(lines, 1.77))
  );
  add('brick-wall-fire', 'layered', ([, fire]) =>
    layer(cut(add.base('brick-wall'), box(16.9, 9.7, 6, 12)), solid(fire))
  );
  add('brick-wall-shield', 'layered', (p) =>
    layer(cut(add.base('brick-wall'), box(18, 9.7, 5, 13)), solid(p[3]))
  );
  add('bridge', 'layered', ([a, b, l, rope, road, r]) =>
    union(stroke([l, road, r], 2.64), stroke([a, b, rope], 2.01))
  );
  add('building', 'cutout', (p) =>
    cut(solid(p.at(-1)), solid(p[9], 0.44), stroke(p.slice(0, 9), 2.18))
  );
  add('building-complex', 'layered', (p) => facade(p, 2.39));
  add.overlay('building-complex', { plus: [3, 5] });
  add('castle', 'redrawn', ([a, b, door, r, , , , l]) =>
    cut(
      union(
        box(5, 4.35, 14, 7),
        box(1.35, 10.55, 21.3, 11.1, 2),
        stroke([a, b, l, r, 'M2.5 9V13', 'M21.5 9V13'], 2.27)
      ),
      doorway(door),
      stroke('M1 11H23', 1.77)
    )
  );
  add('church', 'layered', ([a, b, door, wings, center]) =>
    layer(
      solid(wings),
      cut(solid(center), doorway(door), stroke([a, b], 1.94)),
      1.28
    )
  );
  add('concierge-bell', 'layered', ([rim, dome, a, b]) =>
    layer(union(solid(dome), stroke([a, b], 2.28)), solid(rim, 0.44))
  );
  add('construction', 'cutout', ([sign, a, b, c, d, ...stripes]) =>
    cut(union(solid(sign), stroke([a, b, c, d], 2.4)), stroke(stripes, 2))
  );
  add('dam', 'layered', (p) => union(solid(p[6]), stroke(p.slice(0, 6), 2.26)));
  add('door-closed', 'cutout', ([door, base, knob]) =>
    cut(union(solid(door), stroke(base, 2.5)), stroke(knob, 2.74))
  );
  add('door-closed-cog', 'layered', () =>
    layer(add.base('door-closed'), gear(18, 18))
  );
  add('door-closed-locked', 'layered', ([, , arch, , lock]) =>
    layer(add.base('door-closed'), union(solid(lock), stroke(arch, 2.08)))
  );
  add('door-closed-package', 'layered', ([line, , , , pkg]) =>
    layer(add.base('door-closed'), cut(solid(pkg), stroke(line, 1.86)))
  );
  add('door-open', 'layered', ([l, edge, dot, door, r]) =>
    cut(union(solid(door), stroke([l, edge, r], 2.35)), stroke(dot, 2.66))
  );
  add('door-stairwell', 'cutout', ([a, b, door, c, rim]) =>
    cut(union(solid(door), stroke(rim, 2.28)), stroke([a, b, c], 1.96))
  );
  add('factory', 'cutout', ([a, b, body, c]) =>
    cut(solid(body), stroke([a, b, c], 2.26))
  );
  add('fence', 'layered', ([l, a, b, m, c, d, r]) =>
    union(solid([l, m, r]), stroke([a, b, c, d], 2.33))
  );
  add('hospital', 'layered', ([v, door, h, wings]) =>
    facade([v, h, door, wings], 2.38)
  );
  add('hotel', 'cutout', (p) =>
    cut(
      solid(p[9]),
      stroke([...p.slice(1, 3), ...p.slice(5, 9)], 2.28),
      stroke(p[4], 1.85),
      box(9.85, 15, 4.3, 8)
    )
  );
  add('house-cog', 'layered', () => layer(add.base('house'), gear(18, 18)));
  add('house-heart', 'cutout', ([heart, body]) =>
    cut(solid(body, 0.8), solid(heart, 0.5))
  );
  add('house-plug', 'cutout', ([l, r, plug]) =>
    cut(
      union(add.base('house'), box(8, 12, 8, 9.8)),
      stroke([l, r, 'M12 16V23'], 2.07),
      solid(plug, 0.5)
    )
  );
  add.overlay('house', { plus: [2, 3] });
  add('house-wifi', 'cutout', ([arc, dot, house, outer]) =>
    cut(solid(house, 0.8), stroke([arc, outer], 1.88), stroke(dot, 2.44))
  );
  add('houses', 'layered', ([back, front]) =>
    layer(solid(back + 'L9 17V7Z'), cut(solid(front), box(7.2, 15, 4.55, 8, 1)))
  );
  add('landmark', 'layered', ([a, roof, ...lines]) =>
    union(solid(roof), stroke([a, ...lines], 2.55))
  );
  add('lectern', 'layered', ([top, leg, foot, mic]) =>
    layer(
      union(solid(top), stroke(mic, 2.24)),
      union(solid(leg), stroke(foot, 2.33))
    )
  );
  add('library-big', 'layered', ([a, line, b]) =>
    layer(cut(solid(a), stroke(line, 1.83)), solid(b), 1.37)
  );
  add('lighthouse', 'redrawn', (p) =>
    cut(
      union(
        solid('M7 22L9 11V6A3 3 0 0 1 15 6V11L17 22Z'),
        stroke([p[0], ...p.slice(2, 9)], 2.16)
      ),
      stroke(p.slice(9), 1.7)
    )
  );
  add('mosque', 'redrawn', ([moon, spire, door, dome]) =>
    layer(
      union(
        stroke([moon, spire], 2.05),
        layer(solid(dome), cut(box(6, 13, 15.67, 9.62, 2), doorway(door)), 1.27)
      ),
      cut(solid('M3 22V6Q3 3 5 2Q7 3 7 6V22Z'), stroke('M2 9H8', 1.72))
    )
  );
  add('school', 'redrawn', ([door, , , wings]) =>
    layer(
      solid(wings),
      cut(solid('M6 21V5L12 2L18 5V21Z'), oval(12, 9, 2.28), doorway(door)),
      1.4
    )
  );
  add('store', 'layered', ([door, roof, body]) =>
    layer(cut(solid(body), doorway(door)), solid(roof))
  );
  add('university', 'cutout', ([door, a, b, body, c, d, window]) =>
    cut(
      solid(body),
      doorway(door),
      stroke([a, b, c, d], 2.03),
      solid(window, 0.31)
    )
  );
  add('utility-pole', 'stroke', (p) => stroke(p, 2.35));
  add('warehouse', 'cutout', ([frame, body, a, b]) =>
    cut(solid(body), stroke([frame, a, b], 1.93))
  );
}
