import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function symbols(add) {
  add('baseline eye-closed summary', 'stroke', (p) => stroke(p, 2.44));
  add('blend', 'layered', ([a, b]) => layer(solid(a), solid(b)));
  add('blocks', 'redrawn', ([, square]) =>
    union(
      solid(square),
      box(1.35, 5.35, 8, 8, 1.42),
      box(1.35, 14.95, 8, 7.7, 1.42),
      box(11, 14.95, 7.7, 7.7, 1.42)
    )
  );
  add('bolt compass contrast', 'cutout', ([body, hole]) =>
    cut(solid(body), solid(hole, 0.68))
  );
  add('cog', 'cutout', (p) =>
    cut(
      union(
        oval(12, 12, 8.63),
        stroke([...p.slice(2, 4), ...p.slice(5, 12), 'M20 12H22'], 2.31)
      ),
      oval(12, 12, 2.44),
      stroke(['M8.82 6.5L12 12L8.82 17.5', 'M14 12H18.35'], 1.96)
    )
  );
  add('cone cylinder', 'layered', (p, { name }) =>
    layer(
      solid(p[name === 'cone' ? 0 : 1]),
      solid(p[name === 'cone' ? 1 : 0], 0.48),
      1.48
    )
  );
  add(
    'copyleft copyright creative-commons crosshair delete diamond-minus diamond-percent pyramid rectangle-ellipsis',
    'cutout',
    ([face, ...lines]) => cut(solid(face), stroke(lines, 2.19))
  );
  add('cuboid', 'cutout', ([a, b, body]) =>
    cut(solid(body), stroke([a, b], 1.97))
  );
  add('diameter', 'layered', ([a, b, ...lines]) =>
    union(solid([a, b]), stroke(lines, 2.38))
  );
  add('diamond-plus', 'cutout', ([a, face, b]) =>
    cut(solid(face), stroke([a, b], 2.19))
  );
  add('dome', 'layered', ([door, spire, r, body, roof, l]) =>
    layer(
      union(solid(roof), stroke(spire, 2.23)),
      cut(solid(body), solid(door, 0.38), stroke([l, r], 1.82))
    )
  );
  add('eye-dashed', 'layered', (p) =>
    union(stroke(p.slice(0, -1), 2.43), solid(p.at(-1), 0.93))
  );
  add('fingerprint-pattern', 'redrawn', () =>
    stroke(
      [
        'M1.97 11.82A10.04 10.04 0 0 1 20.54 6.65',
        'M22 10.93Q22 14.51 21.48 17.46',
        'M1.86 16.37h.01',
        'M5.2 19.56Q6 15.6 6 12A6 6 0 0 1 18 12V13.7',
        'M17.57 18.04L17.1 20.54',
        'M9.27 21.51Q10.02 17.54 10.02 12A2 2 0 0 1 12.02 10',
        'M14.02 13.3Q14.02 18.48 13.19 21.78',
      ],
      2.16
    )
  );
  add('form', 'layered', ([a, b, c, d]) =>
    union(stroke([a, b], 2.37), solid([c, d]))
  );
  add.overlay('funnel', { plus: [1, 2], x: [1, 2] });
  add.overlay('globe', { check: [0], x: [0, 2] });
  const partialGlobe = () =>
    cut(add.base('globe'), 'M12 0Q8 5.5 8 12V13.5H24V0Z');
  add('globe-code', 'layered', () =>
    union(
      partialGlobe(),
      stroke(
        [
          'M14.46 3.23L11.12 6.65L14.46 10.07',
          'M18.91 3.23L22.25 6.65L18.91 10.07',
        ],
        2.32
      )
    )
  );
  add('globe-lock', 'layered', () =>
    union(
      partialGlobe(),
      stroke('M13.9 7.15V4.97a3.05 3.05 0 1 1 6.1 0v2.18', 2.08),
      box(11.46, 6.05, 10.98, 5.57, 1.56)
    )
  );
  add('key', 'redrawn', ([shaft, teeth, head]) =>
    cut(union(solid([teeth, head]), stroke(shaft, 3.4)), oval(16.2, 6.8, 2.28))
  );
  add('key-square', 'cutout', ([head, hole, shaft]) =>
    cut(solid([head, shaft]), stroke(hole, 2.58))
  );
  add('lasso', 'layered', ([a, b, c]) =>
    union(stroke([a, b], 2.48), solid(c, 0.97))
  );
  add('lasso-select', 'layered', ([a, b, c, d, e]) =>
    union(stroke([a, b, c], 2.4), solid([d, e], 0.79))
  );
  add('loader-pinwheel', 'cutout', ([a, b, c, disc]) =>
    cut(solid(disc), stroke([a, b, c], 1.89))
  );
  add('lock-keyhole lock-keyhole-open', 'cutout', ([hole, body, handle]) =>
    cut(union(solid(body), stroke(handle, 2.62)), solid(hole, 1.07))
  );
  add('lock-open', 'layered', ([body, handle]) =>
    union(solid(body), stroke(handle, 2.7))
  );
  add('pin', 'layered', ([needle, body]) =>
    union(solid(body), stroke(needle, 2.42))
  );
  add('quote shapes', 'silhouette', (p) => solid(p, 0.73));
  add('rectangle-circle', 'layered', ([, circle]) =>
    layer(box(1.35, 3.35, 12.4, 17.3, 2.62), solid(circle))
  );
  add('rotate-ccw-key', 'layered', ([stem, bit, arc, tip, ring]) =>
    union(
      solid(ring, 0.95),
      stroke([stem, bit], 2.28),
      stroke([arc, tip], 2.53)
    )
  );
  add('send', 'redrawn', ([body]) =>
    cut(solid(body, 0.8), stroke('M10 14L17.69 6.31', 2.06))
  );
  add('send-horizontal', 'redrawn', ([body]) =>
    cut(solid(body, 0.8), stroke('M4 12H16.5', 2.06))
  );
  add('settings-2', 'layered', ([a, b, l, r]) =>
    union(stroke([a, b], 2.62), solid([l, r], 0.92))
  );
  add('share-2', 'layered', ([a, b, c, l, r]) =>
    union(stroke([l, r], 2.43), solid([a, b, c], 0.82))
  );
  add('spline', 'layered', ([a, b, path]) =>
    union(solid([a, b], 0.87), stroke(path, 2.61))
  );
  add('spline-pointer', 'layered', ([pointer, path, a, b]) =>
    union(solid([pointer, a, b], 0.76), stroke(path, 2.55))
  );
  add('stamp', 'layered', ([handle, base, line]) =>
    union(solid([handle, base]), stroke(line, 2.34))
  );
  add('sticker', 'cutout', ([face, fold, a, b, mouth]) =>
    cut(solid(face), stroke([fold, mouth], 1.82), stroke([a, b], 2.5))
  );
  add('tangent', 'layered', ([a, line, b, arc]) =>
    union(solid([a, b]), stroke([line, arc], 2.47))
  );
  add('timeline', 'layered', (p) =>
    union(stroke(p.slice(0, 5), 2.5), solid(p.slice(5)))
  );
  add('toggle-left toggle-right', 'cutout', ([knob, track]) =>
    cut(solid(track), solid(knob, 0.97))
  );
  add('torus', 'cutout', ([hole, body]) => cut(solid(body), solid(hole, 0.68)));
  add('vote', 'cutout', ([check, body, base]) =>
    cut(union(solid(body), stroke(base, 2.42)), stroke(check, 2.13))
  );
  add('workflow', 'layered', ([first, line, last]) =>
    union(solid([first, last]), stroke(line, 2.44))
  );
}
