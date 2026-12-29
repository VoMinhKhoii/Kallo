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

function plane(y) {
  return solid(`M2 ${y}l10 -5 10 5 -10 5Z`, 0.82);
}

export function organize(add) {
  add('hourglass', 'layered', ([top, base, a, b]) =>
    union(solid([a, b], 0.81), stroke([top, base], 2.31))
  );
  add('hourglass-cog', 'layered', () =>
    layer(add.base('hourglass'), gear(18, 18))
  );
  add.overlay('image', { minus: [1] });
  add('image-up image-down image-play', 'redrawn', (p, { name }) => {
    const backdrop = cut(
      box(2.35, 2.35, 19.3, 19.3, 2.65),
      oval(8.05, 8.25, 2.15),
      stroke('M3.65 21.9L13.7 11.85Q15.25 10.3 16.8 11.85L19 14.05', 1.86),
      box(11.4, 12.1, 14, 14, 4.15)
    );
    if (name === 'image-play') return union(backdrop, solid(p[0], 0.68));
    const arrow =
      name === 'image-up'
        ? 'M13.9 17.5L17.4 14L20.9 17.5'
        : 'M13.9 18.45L17.4 21.95L20.9 18.45';
    return union(backdrop, stroke([arrow, 'M17.4 14.1V21.85'], 2.38));
  });
  add('image-upscale', 'cutout', (p) =>
    union(
      stroke([...p.slice(0, 5), p[6]], 2.23),
      cut(solid(p[7]), stroke(p[5], 1.83))
    )
  );
  add('layers layers-2', 'layered', ([top, ...lines]) =>
    union(solid(top), stroke(lines, 2.39))
  );
  add('layer-arrow-down layer-arrow-up', 'layered', (p, { name }) =>
    layer(plane(name.endsWith('up') ? 14 : 10), stroke([p[0], p.at(-1)], 2.43))
  );
  add('layers-arrow-down layers-arrow-up', 'layered', (p, { name }) =>
    layer(
      name.endsWith('up')
        ? union(plane(12), stroke(p[1], 2.38))
        : union(plane(7), stroke(p.slice(1, 3), 2.38)),
      stroke([p[0], p.at(-1)], 2.41)
    )
  );
  add.overlay('layers', { minus: [1], plus: [1, 2] });
  add('list-clock', 'layered', ([hands, a, b, c]) =>
    union(stroke([a, b, c], 2.4), timepiece(16, 15, 6.68, hands))
  );
  add('list-music list-todo list-video', 'layered', (p) =>
    union(stroke(p.slice(0, -1), 2.49), solid(p.at(-1), 0.72))
  );
  add('save', 'cutout', ([body, lower, upper]) =>
    cut(solid(body), stroke(lower, 1.93), solid(upper, 0.23))
  );
  add('save-all', 'layered', ([slot, line, back, body]) =>
    layer(
      solid(back + 'L6 6Z'),
      cut(solid(body), stroke(line, 1.78), solid(slot, 0.2))
    )
  );
  add.overlay('save', { check: [1], plus: [2, 3] });
  add('save-pen', 'layered', ([, pen]) =>
    layer(cut(add.base('save'), box(16, 16, 8, 8)), solid(pen))
  );
  add('scroll', 'redrawn', () =>
    cut(
      solid(
        'M2 8V5A2 2 0 0 1 4 3H17A2 2 0 0 1 19 5V17H22V19A2 2 0 0 1 20 21H8A2 2 0 0 1 6 19V8Z'
      ),
      stroke(['M4 3Q6 3 6 5V9', 'M9 21Q10 20 10 18Q10 17 12 17H21'], 1.73)
    )
  );
  add('scroll-text', 'cutout', ([a, b]) =>
    cut(add.base('scroll'), stroke([a, b], 1.92))
  );
  add('timer', 'cutout', ([top, hand]) =>
    union(timepiece(12, 14, 8.69, hand), stroke(top, 2.38))
  );
  add('timer-reset', 'layered', ([top, hand, , arrow]) =>
    layer(
      union(timepiece(12, 14, 8.69, hand), stroke(top, 2.38)),
      stroke(arrow, 2.41)
    )
  );
  add('wallpaper', 'cutout', ([, , land, sun]) =>
    cut(add.base('monitor'), stroke(land, 1.95), sun)
  );
}
