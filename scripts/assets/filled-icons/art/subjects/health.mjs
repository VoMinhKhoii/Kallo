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

function fingers([index, middle, ring, little], grabbing = false) {
  const tips = [index, middle, ring, little];
  const thumb = grabbing
    ? 'M6 14A2 2 0 0 0 2 14A8 8 0 0 0 10 22H14A8 8 0 0 0 22 14V13H6Z'
    : 'M6 13.9L5.24 13.24A2 2 0 0 0 2.41 16.07L6 19.66Q8.35 22 12 22H14A8 8 0 0 0 22 14V12H6Z';
  const hand = union(
    solid(thumb),
    ...tips.map((y, i) => box(5.36 + i * 4.13, y - 0.67, 4.92, 17 - y, 2.45))
  );
  return cut(
    hand,
    stroke(
      grabbing ? 'M5.42 10.21L6.37 14.65' : 'M4.73 11.62L7.65 14.79',
      1.65
    ),
    stroke(
      tips
        .slice(1)
        .map(
          (y, i) =>
            `M${9.91 + i * 4.13} ${Math.max(y, tips[i]) - 1.7}V${Math.max(11.15, y + 3.2)}`
        ),
      1.82
    )
  );
}

function offered(y) {
  return cut(
    solid(
      `M2.75 ${14 + y}l5.3-5.22q.83-.78 2-.78h3a2 2 0 0 1 1.55 3.26l4.05-3.72a2 2 0 0 1 2.85 2.85l-4.5 4.38q-1.2 1.23-3 1.23h-4q-.97 0-1.85.83L7 ${18 + y}Z`
    ),
    stroke(`M10.7 ${12 + y}h2.2q2 0 3.2-2.11`, 1.77)
  );
}

export function health(add) {
  add('accessibility', 'layered', ([head, ...body]) =>
    union(solid(head, 1.38), stroke(body, 2.63))
  );
  add('bandage', 'cutout', (p) =>
    cut(solid(p[6]), stroke(p.slice(0, 4), 2.26), stroke(p.slice(4, 6), 1.77))
  );
  add('beaker', 'cutout', ([rim, body, level]) =>
    cut(union(solid(body), stroke(rim, 2.4)), stroke(level, 1.94))
  );
  add('biceps-flexed', 'redrawn', ([body, muscle]) =>
    cut(solid(body + 'Q7.8 9 9.7 13.5Z'), stroke(muscle, 2.04))
  );
  add('biohazard', 'layered', ([core, ...lines]) =>
    union(solid(core), stroke(lines, 2.34))
  );
  add('bone-fracture', 'layered', (p) =>
    union(solid([p[0], p[5]]), stroke(p.slice(1, 5), 2.28))
  );
  add('brain', 'redrawn', ([, crease]) =>
    cut(
      union(
        box(4, 4, 16, 16, 5),
        oval(9, 5.38, 4.03),
        oval(15, 5.38, 4.03),
        ...[-1, 1].flatMap((side) => [
          oval(12 + side * 4.7, 8.95, 4.93),
          oval(12 + side * 5.6, 14.23, 5.03),
          oval(12 + side * 4, 18, 4.68),
        ])
      ),
      stroke(
        [
          'M12 0V24',
          crease,
          'M1.5 10.6L5.05 11.86',
          'M22.5 10.6L18.95 11.86',
          'M6.2 17.7L3 18.5',
          'M17.8 17.7L21 18.5',
        ],
        1.8
      )
    )
  );
  add('brain-cog', 'layered', () =>
    layer(cut(add.base('brain'), oval(12, 12, 6.2)), gear(12, 12))
  );
  add('cigarette', 'cutout', ([body, a, b, c, filter]) =>
    cut(
      union(solid(body), stroke([a, c], 2.27), solid(b)),
      stroke(filter, 1.93)
    )
  );
  add('dna', 'redrawn', () =>
    union(
      stroke(
        [
          'M2.1 14.6C7.71 8.56 16.29 15.44 21.9 9.4',
          'M9.4 21.9C15.44 16.29 8.56 7.71 14.6 2.1',
        ],
        2.31
      ),
      stroke(
        [
          'M2.65 14.24L9.76 21.35',
          'M14.24 2.65L21.35 9.76',
          'M6.27 12.13L11.87 17.73',
          'M12.13 6.27L17.73 11.87',
        ],
        1.83
      )
    )
  );
  add('ear', 'cutout', ([ear, inner]) =>
    cut(solid(ear, 0.76), stroke(inner, 2.16))
  );
  add('flask-conical flask-round', 'cutout', ([body, water, rim]) =>
    cut(union(solid(body), stroke(rim, 2.21)), stroke(water, 1.93))
  );
  add('glasses', 'layered', ([l, r, ...frame]) =>
    union(solid([l, r]), stroke(frame, 2.25))
  );
  add('hand', 'redrawn', () => fingers([4, 2, 4, 6]));
  add('hand-grab', 'redrawn', () => fingers([7, 6, 7, 9], true));
  add('hand-metal', 'redrawn', () => fingers([2.45, 8.35, 9.1, 3.95]));
  add('pointer', 'redrawn', () => fingers([2, 7, 8, 9]));
  add('hand-coins', 'redrawn', (p) =>
    layer(solid(p.slice(3)), offered(3), 1.25)
  );
  add('hand-heart', 'redrawn', () =>
    layer(
      solid(
        'M15.65 10.96L10.95 6.57C7.88 3.5 12.51 .16 15.6 3.64C18.45 .1 23.22 3.45 20.37 6.57Z',
        0.44
      ),
      offered(3),
      1.25
    )
  );
  add('hand-helping', 'redrawn', () => offered(0));
  add('hand-fist', 'redrawn', () =>
    cut(
      union(
        box(2.35, 7.05, 19.3, 15.55, 8.67),
        box(4.35, 2.35, 5.15, 13, 2.64),
        box(8.35, 1.35, 5.3, 13, 2.65),
        box(12.35, 2.35, 5.3, 13, 2.65),
        box(16.35, 4.35, 5.3, 12, 2.65)
      ),
      stroke(
        [
          'M3.5 10L7 6.5H12.5Q15 6.5 15 9Q15 11.5 12.5 11.5H10L8.5 13Q12.5 13.5 12.5 17',
          'M9 2V6.5',
          'M13 2V6.5',
          'M17 3V10',
        ],
        1.62
      )
    )
  );
  add('hand-platter', 'redrawn', ([button, , , rim, cover]) =>
    union(
      solid(cover),
      stroke([rim, button], 2.37),
      cut(
        solid(
          'M2 14H14Q16 14 16 16L19 14Q22 13 22 16L17 21Q16 22 14 22H10L6 19H2Z'
        ),
        stroke('M12 18H14Q16 18 16 15', 1.64)
      )
    )
  );
  add('handshake', 'redrawn', () =>
    cut(
      solid(
        'M3 3L11 4Q15 1.3 19 4L21 3L22 14H20L13.5 20.5Q10.5 22.8 8.2 20.5L2 14Z'
      ),
      stroke(
        [
          'M12 3L7.5 7.5Q5.2 10 7.55 11.82Q9 13 11 11L12.25 9.75Q14 8 16 10L20 14',
          'M14 14L17.4 17.4',
          'M10.6 16.4L14.1 19.9',
        ],
        1.84
      )
    )
  );
  add('hat-glasses', 'layered', ([bridge, hat, rim, l, r]) =>
    union(stroke([bridge, rim], 2.34), solid([hat, l, r]))
  );
  add('iv-bag', 'cutout', ([cord, fluid, bag]) =>
    cut(union(solid(bag), stroke(cord, 2.32)), stroke(fluid, 1.93))
  );
  add(
    'mars mars-stroke non-binary transgender venus venus-and-mars',
    'layered',
    (p) => union(solid(p.at(-1)), stroke(p.slice(0, -1), 2.43))
  );
  add('microscope', 'layered', ([stage, base, arm, plate, tube, lens]) =>
    union(solid([tube, lens]), stroke([stage, base, arm, plate], 2.25))
  );
  add('mouth', 'cutout', ([line, body]) =>
    cut(solid(body), stroke(line, 2.02))
  );
  add('pill thumbs-up thumbs-down', 'cutout', ([body, seam]) =>
    cut(solid(body), stroke(seam, 2.13))
  );
  add('pill-bottle', 'layered', ([label, bottle, lid]) =>
    layer(cut(solid(bottle), solid(label, 0.33)), solid(lid))
  );
  add('pipette', 'layered', ([tube, dropper, tip]) =>
    layer(union(solid(tube), stroke(tip, 2.32)), solid(dropper))
  );
  add('radiation', 'silhouette', ([dot, ...wedges]) =>
    union(stroke(dot, 3.62), solid(wedges, 0.51))
  );
  add('skull', 'cutout', ([nose, skull, a, b]) =>
    cut(solid(skull), solid(nose, 0.82), solid([a, b], 1.14))
  );
  add('speech', 'layered', ([person, ...waves]) =>
    union(solid(person), stroke(waves, 2.43))
  );
  add('stethoscope', 'layered', (p) =>
    union(solid(p[4], 0.93), stroke(p.slice(0, 4), 2.38))
  );
  add('syringe', 'cutout', ([push, plunger, body, line, needle, rim]) =>
    cut(
      union(solid(body), stroke([push, plunger, needle, rim], 2.25)),
      stroke(line, 1.87)
    )
  );
  add('tablets', 'cutout', ([a, b, c, d]) =>
    cut(solid([a, b]), stroke([c, d], 1.96))
  );
  add('test-tube test-tube-diagonal', 'cutout', ([body, top, level]) =>
    cut(union(solid(body), stroke(top, 2.11)), stroke(level, 1.79))
  );
  add('test-tubes', 'cutout', ([l, r, a, b, c, d]) =>
    cut(union(solid([l, r]), stroke([a, b], 2.13)), stroke([c, d], 1.79))
  );
  add('toothbrush', 'layered', ([handle, head]) =>
    union(stroke(handle, 2.79), solid(head))
  );
  add('toothbrush-sparkles', 'layered', (p) =>
    union(add.base('toothbrush'), stroke([p[0], ...p.slice(4)], 2.12))
  );
  add('tube-lotion', 'layered', ([cap, body, line]) =>
    layer(solid(cap), cut(solid(body), stroke(line, 1.94)), 1.26)
  );
  add('virus', 'cutout', (p) =>
    cut(
      union(solid(p[19]), stroke([...p.slice(1, 5), ...p.slice(6, 18)], 2.15)),
      stroke([p[0], p[5], p[18]], 2.44)
    )
  );
}
