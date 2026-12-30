import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

function fingers([index, middle, ring, little]) {
  const tips = [index, middle, ring, little];
  const thumb =
    'M6 13.9L5.24 13.24A2 2 0 0 0 2.41 16.07L6 19.66Q8.35 22 12 22H14A8 8 0 0 0 22 14V12H6Z';
  const hand = union(
    solid(thumb),
    ...tips.map((y, i) => box(5.36 + i * 4.13, y - 0.67, 4.92, 17 - y, 2.45))
  );
  return cut(
    hand,
    stroke('M4.73 11.62L7.65 14.79', 1.65),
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

function foldedHand(horns) {
  const thumb = horns
    ? 'M6.15 12.46L7.76 14.07A.97.97 0 0 1 6.39 15.44L3.88 12.93C2.34 11.39 .12 13.7 1.73 15.42L5.48 19.52Q8.36 22.72 12.4 22.72'
    : 'M6.15 13.98Q6.15 15.1 5.19 15.1Q4.39 15.1 4.21 14.18L3.98 13.08C3.5 11.21 1.15 11.73 1.15 13.78C1.15 18.86 5.02 22.72 10.14 22.72';
  const tips = horns ? [3.5, 8.48, 9.42, 5.25] : [7.88, 6.54, 7.88, 9.67];
  const palm = thumb + 'H14.1C19.1 22.72 22.85 18.95 22.85 14.12V10.2H6.15Z';
  return cut(
    union(
      palm,
      stroke(
        tips.map((y, i) => `M${7.525 + 4.65 * i} ${y}V10.7`),
        2.75
      )
    ),
    stroke(['M9.85 9V10.52', 'M14.5 9V11.12', 'M19.15 9V11.81'], 1.9)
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
  add('brain-cog', 'layered', () => {
    const lobes = union(
      ...[-1, 1].flatMap((side) => [
        oval(12 + side * 3.24, 5.65, 4.39),
        oval(12 + side * 5.62, 9.09, 4.67),
        oval(12 + side * 5.93, 14.2, 4.99),
        oval(12 + side * 3.76, 18.02, 4.72),
      ])
    );
    const teeth = Array.from({ length: 4 }, (_, i) => {
      const a = ((2 * i + 1) * Math.PI) / 8;
      const point = (x, y) =>
        [
          12 + x * Math.cos(a) - y * Math.sin(a),
          12 + x * Math.sin(a) + y * Math.cos(a),
        ].join(' ');
      return `M${point(5.72, -0.79)}L${point(5.72, 0.79)}L${point(-5.72, 0.79)}L${point(-5.72, -0.79)}Z`;
    });
    const cog = union(oval(12, 12, 4.62), solid(teeth, 0.43));
    const folds = stroke(
      [
        'M12 0V4.27M12 19.73V24',
        'M1.4 10.58L4.23 11.42',
        'M22.6 10.58L19.77 11.42',
        'M2.96 18.29L5.04 17.51',
        'M21.04 18.29L18.96 17.51',
      ],
      1.93
    );
    return union(cut(lobes, folds, cog), oval(12, 12, 2.15));
  });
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
          'M2.12 15.4C7.65 6.96 16.35 17.04 21.88 8.6',
          'M8.6 21.88C17.04 16.35 6.96 7.65 15.4 2.12',
        ],
        2.42
      ),
      stroke(
        [
          'M2.36 15.03L8.97 21.64',
          'M15.03 2.36L21.64 8.97',
          'M5.13 12.42L11.58 18.87',
          'M12.42 5.13L18.87 11.58',
        ],
        1.84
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
  add('hand-grab hand-metal', 'redrawn', (_, { name }) =>
    foldedHand(name === 'hand-metal')
  );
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
        'M2.1 14.08Q2.1 11.68 3.79 9.98L6.95 6.42H21.9V13.72C21.9 18.83 18.13 22.75 13.23 22.75H10.79C5.91 22.75 2.1 18.77 2.1 14.08Z',
        box(4.07, 2.29, 3.02, 9, 1.51),
        box(9, 1.23, 3.02, 9, 1.51),
        box(13.94, 2.3, 3.02, 10, 1.51),
        box(18.88, 4.25, 3.02, 10, 1.51)
      ),
      stroke(
        [
          'M2.15 10.54L5.5 7.2Q6.62 6.07 8.38 6.07H11.97C15.78 6.07 15.78 11.61 11.97 11.61H10.35L8.6 13.42Q12.3 13.77 12.3 17.12',
          'M17.92 5.78V10.15',
        ],
        1.92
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
    union(
      'M7.6 7.95L11.19 4.36Q14.05 1.49 17.6 3.15Q18.47 3.59 19.3 3.37L20.47 3.07Q21.86 2.74 21.99 4.14L22.89 13.19Q23.02 14.37 21.64 14.37L15.72 8.45Q13.41 6.12 11.09 8.45L9.58 9.96C8.2 11.34 6.21 9.34 7.6 7.95Z',
      'M2.02 4.35Q2.14 3.07 3.37 3.07H9.84L6.26 6.65C3.04 9.89 7.72 14.48 10.93 11.28L12.38 9.83Q13.42 8.82 14.4 9.84L19.4 14.84C20.71 16.18 18.72 18.13 17.46 16.84L14.69 14.07A.94.94 0 0 0 13.36 15.4L15.65 17.69C17 19.04 14.97 21 13.66 19.69L11.39 17.42A.94.94 0 0 0 10.06 18.75L11.31 20C12.61 21.3 10.52 23.37 9.16 22.01L1.79 14.64Q1.06 13.91 1.17 12.99Z'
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
