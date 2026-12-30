import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function nature(add) {
  add('bird', 'cutout', ([eye, body, beak, l, r, wing]) =>
    cut(
      union(solid(body), solid(beak, 0.84), stroke([l, r], 2.18)),
      stroke(eye, 2.41),
      stroke(wing, 1.9)
    )
  );
  add('bubbles', 'cutout', ([shine, ...bubbles]) =>
    cut(solid(bubbles, 0.7), stroke(shine, 1.98))
  );
  add('cannabis', 'layered', ([stem, leaf]) =>
    union(solid(leaf, 0.5), stroke(stem, 2.37))
  );
  add('cat', 'cutout', ([face, a, b, nose]) =>
    cut(solid(face, 0.69), stroke([a, b], 2.52), solid(nose, 0.98))
  );
  add('clover', 'cutout', ([, leaves, vein]) =>
    cut(
      union(solid(leaves), stroke('M2 22L8 16', 2.31)),
      stroke(['M15 9L9 15', vein], 1.93)
    )
  );
  add('dog', 'redrawn', ([nose, l, face, r, ears]) =>
    cut(
      union(solid(ears + 'L19 12H5Z'), solid(face)),
      stroke([l, r], 2.47),
      solid(nose, 0.92),
      stroke(['M4 11Q7 11.6 8.5 8.5', 'M20 11Q17 11.6 15.5 8.5'], 1.71)
    )
  );
  add('feather', 'cutout', ([plume, , notch]) =>
    cut(
      union(solid(plume), stroke('M2 22L6 18', 2.32)),
      stroke(['M5.8 18.2L16 8', notch], 1.9)
    )
  );
  add('fishing-hook fishing-rod', 'layered', ([a, b, loop]) =>
    union(stroke([a, b], 2.44), solid(loop, 0.85))
  );
  add('flame-kindling', 'layered', ([body, l, r]) =>
    union(solid(body), stroke([l, r], 2.51))
  );
  add('flower', 'cutout', ([center, petals]) =>
    cut(solid(petals), solid(center, 0.42))
  );
  add('flower-2', 'redrawn', ([, center, stem, a, b]) =>
    cut(
      union(
        oval(9, 5, 3.62),
        oval(15, 5, 3.62),
        oval(9, 11, 3.62),
        oval(15, 11, 3.62),
        solid([a, b]),
        stroke(stem, 2.32)
      ),
      solid(center, 0.45)
    )
  );
  add('footprints', 'cutout', ([l, r, a, b]) =>
    cut(solid([l, r]), stroke([a, b], 1.83))
  );
  add('galaxy', 'layered', ([a, b, c, d, star]) =>
    union(stroke([a, b, c, d], 2.55), solid(star, 1.13))
  );
  add('germ', 'cutout', (p) =>
    cut(
      union(solid(p[10]), stroke([p[0], ...p.slice(2, 8), p[9]], 2.22)),
      solid(p[11], 0.35),
      stroke([p[1], p[8]], 2.05)
    )
  );
  add('leaf', 'redrawn', ([leaf]) =>
    cut(
      union(solid(leaf), stroke('M2 21Q3 17.5 6.1 16.25', 2.33)),
      stroke('M5 17Q10 15 14.5 10.3', 2.04)
    )
  );
  add('mountain-snow', 'cutout', ([peak, line]) =>
    cut(solid(peak), stroke(line, 1.95))
  );
  add('orbit', 'layered', ([a, b, ...planets]) =>
    union(solid(planets, 0.75), stroke([a, b], 2.29))
  );
  add('origami', 'redrawn', () =>
    union(
      'M14.35 2.09H20.5C21.91 2.09 22.45 3.73 21.4 4.63L17.81 7.72Z',
      'M10.92 8.19V3.81Q10.92 2.28 12.03 2.09L22.38 18.17Q22.89 19 22.37 19.72Z',
      'M3.14 6.88C3.14 5.16 4.89 4.36 6.19 5.6L20.91 21.31Q20.31 21.96 19.03 21.96H11.83L4.14 14.22Q3.14 13.22 3.14 11.74Z',
      'M4.02 16.84L9.14 21.96H6.48Q5.28 21.96 4.46 21.21L1.78 18.94Q.55 16.84 2.72 16.84Z'
    )
  );
  add('panda', 'cutout', ([nose, a, l, face, r, b]) =>
    cut(
      solid(face),
      solid(nose, 0.91),
      stroke([a, b], 3.41),
      stroke([l, r], 1.91)
    )
  );
  add('paw-print', 'silhouette', (p) => solid(p, 0.7));
  add('plant-pot', 'redrawn', ([, pot, rim]) =>
    layer(
      union(
        solid('M14 8V6Q14 2 18 2H20V4Q20 8 16 8Z'),
        solid('M12 12C9 14 4 12 4 8C8 5 12 8 12 12Z'),
        stroke('M15 7Q10.5 11 13 17', 2.14)
      ),
      union(solid(pot), stroke(rim, 2.17)),
      1.29
    )
  );
  add('rabbit', 'layered', ([leg, eye, body, ear, tail]) =>
    layer(
      solid([ear, tail], 0.73),
      cut(solid(body), stroke(leg, 1.86), stroke(eye, 2.48)),
      1.2
    )
  );
  add('rat', 'redrawn', () =>
    cut(
      union(
        stroke('M13.1 21.91H4.36A2.21 2.21 0 0 1 4.36 17.49H15.53', 2.2),
        'M7.83 18.59C4.98 18.59 3.02 16.51 3.02 13.85C3.02 9.63 6.05 6.73 10.06 6.19C8.55 2.02 14.47-.75 16.95 2.88C20.54.83 24.29 5.69 20.85 8.62L22.71 11.18C23.63 12.45 22.68 14.22 21 13.99L18.82 13.69Q16.87 13.45 16.87 15.55V17.55Q16.87 18.59 15.73 18.59Z'
      ),
      stroke('M9.76 11.77C12.18 11.27 13.94 13.73 12.62 15.84', 1.92),
      oval(17.68, 9.9, 1.28),
      stroke('M9.22 5.25C11.91 9.36 16.15 7.42 16.37 4.94', 1.91)
    )
  );
  add('rose', 'redrawn', ([, , leaf, stem]) =>
    union(
      solid(leaf, 0.64),
      stroke(stem, 2.33),
      cut(
        'M9 10.54C7.79 6.92 9.89 3.87 13.47 2.24C17.64.14 20.96 1.62 21.59 5.3C24.69 8.75 22.01 13.36 18.78 14.59C14.29 16.31 10.36 14.9 9 10.54Z',
        stroke(
          [
            'M13.63 1.3C10.05 8.06 13.53 11.66 17.06 11.42Q19.49 11.09 19.66 8.9',
            'M23.2 7.89Q21.45 4.08 17.72 5.08Q15.2 5.76 16.17 8.23',
          ],
          1.95
        )
      )
    )
  );
  add('shell', 'stroke', (p) => stroke(p, 2.6));
  add('shrub', 'redrawn', ([, , crown]) =>
    union(
      cut(solid(crown), stroke(['M12 21V16L10 14', 'M12 17L15 14'], 1.9)),
      stroke('M12 19v3', 2.42)
    )
  );
  add('snail', 'layered', ([swirl, shell, body, a, b]) =>
    layer(
      union(solid(body), stroke([a, b], 2.11)),
      cut(solid(shell), stroke(swirl, 1.86)),
      1.2
    )
  );
  add('squirrel', 'redrawn', () => {
    const tail =
      'M7.95 22.76C4.19 22.76 2.03 20.01 2.03 16.76C2.03 11.94 6.35 10.28 6.35 6.54Q6.35 5.43 5.37 5.43Q4.39 5.43 4.39 6.51C4.39 8.7 1.08 8.77 1.08 6.14C1.08 3.33 3.53 1.15 6.38 1.15C9.7 1.15 11.95 3.59 11.95 6.58Q11.95 7.69 11.48 8.61';
    const back =
      'C8.38 9.7 5.59 12.4 5.59 17.1A1.08 1.08 0 0 0 7.75 17.1C7.75 13.62 9.89 11.66 13.18 10.48';
    const profile =
      'L13.3 9.08Q13.76 6.46 16.3 5.36L17.4 4.04Q18.95 2.26 18.95 4.61V8.28Q22.89 9.13 22.89 13.28V14.78Q22.89 17.9 19.78 17.9H19.29Q17.06 17.9 17.06 20.02V20.56H18.02A1.1 1.1 0 0 1 18.02 22.76Z';
    return cut(
      tail + back + profile,
      oval(18.35, 13.08, 1.31),
      stroke('M11.51 16.11C14.85 16.1 15.56 19.73 13.53 23.35', 1.92)
    );
  });
  add('stone', 'cutout', ([body, a, b]) =>
    cut(solid(body), stroke([a, b], 1.85))
  );
  add('tree-deciduous tree-pine', 'layered', ([crown, trunk]) =>
    union(solid(crown), stroke(trunk, 2.79))
  );
  add('tree-palm', 'layered', ([l, r, front, trunk]) =>
    layer(
      union(
        solid([l, r], 0.73),
        solid(trunk + 'H10.9Q12.25 16.77 11 15.5Z', 0.73)
      ),
      solid(front, 0.65),
      1.36
    )
  );
  add('trees', 'layered', ([a, x, y, b]) =>
    layer(
      union(solid(b + 'L8 18Z'), stroke(y, 2.43)),
      union(solid(a), stroke(x, 2.43)),
      1.31
    )
  );
  add('turtle', 'redrawn', ([legs, a, b]) =>
    cut(
      union(
        solid(legs),
        solid('M2 14A8 8 0 0 1 18 14H2Z'),
        box(16, 9.35, 6.65, 5.3, 2.65)
      ),
      stroke([a, b, 'M6 14L8 10H12L14 14'], 1.67)
    )
  );
  add('worm', 'layered', ([a, b, body]) =>
    union(solid(body), stroke([a, b], 2.32))
  );
}
