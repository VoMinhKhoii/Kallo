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
      'M11.6 9.1V4Q11.6 2.25 13.35 2.25H19.45Q20.9 2.25 20.9 3.73Q20.9 4.44 20.35 4.89L15.92 8.6Z',
      'M12.8 10.56L16.23 10.27L21.48 18.6Q21.94 19.4 20.92 19.97Z',
      'M3.3 6.35Q3.3 4.67 5.11 4.67Q5.89 4.67 6.39 5.23L20.19 20.78Q19.62 21.7 18.75 21.7H12.25L4.44 13.89Q3.3 12.75 3.3 11.27Z',
      'M5.4 17.21L9.9 21.7H6.38Q5.65 21.7 5.14 21.34L2.23 19Q.71 17.21 2.82 17.21Z'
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
  add('rat', 'redrawn', ([tail, leg, , head, body]) =>
    cut(
      union(
        stroke(tail, 2.18),
        solid(head + 'L9 17L11 7Z'),
        solid(body + 'L16 18L18 8Z')
      ),
      stroke(leg, 1.88),
      oval(17.62, 9.78, 1.17),
      stroke('M11.8 6.68Q15.7 8.36 16.55 4.58', 1.63)
    )
  );
  add('rose', 'redrawn', ([, , leaf, stem]) =>
    union(
      solid(leaf),
      stroke(stem, 2.21),
      cut(
        'M9.12 10.15C8.05 6.1 10.41 3.76 13.15 2.14C16.51 .19 20.1 1.53 21 4.95C23.75 7.39 23.04 12.21 19.69 13.97C15.11 16.48 10.53 15.02 9.12 10.15Z',
        stroke(
          'M22.15 7.33C20.97 5.04 18.66 4.83 17.15 5.76Q15.84 6.57 16.79 7.88M14.12 1.39C10.04 5.39 12.62 11.91 17.02 11.07Q19.35 10.72 19.54 8.65',
          1.68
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
  add('squirrel', 'redrawn', ([leg, face, eye, tail]) =>
    cut(
      union(solid(tail + 'L18 6Z'), solid(face + 'L12 16Z')),
      stroke(eye, 2.45),
      stroke(leg, 1.77),
      stroke(['M7 17Q7 13 11 11', 'M1.65 8.95Q6.7 10.47 6.46 6.53'], 1.71)
    )
  );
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
