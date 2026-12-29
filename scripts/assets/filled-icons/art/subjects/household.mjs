import {
  box,
  cut,
  layer,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function household(add) {
  add('amphora', 'redrawn', ([, l, , r, foot, top]) =>
    union(
      solid('M10 2V8Q6 10 6 14Q6 19 11 22H13Q18 19 18 14Q18 10 14 8V2Z'),
      stroke([l, r, foot, top], 2.06)
    )
  );
  add('armchair sofa', 'layered', ([, seat, l, r, divider]) =>
    layer(
      divider
        ? cut(box(3.35, 3.35, 17.3, 12, 2.65), stroke(divider, 1.93))
        : box(4.35, 3.35, 15.3, 12, 2.65),
      union(solid(seat), stroke([l, r], 2.35))
    )
  );
  add('bath', 'redrawn', ([tap, l, rim, r]) =>
    union(
      solid('M4 12V17Q4 19 6 19H18Q20 19 20 17V12Z'),
      stroke([tap, l, rim, r, 'M9 5Q4 .1 4 5V12'], 2.33)
    )
  );
  add('bed', 'redrawn', ([post, , , split]) =>
    cut(
      union(
        solid('M2 8H18Q22 8 22 12V17H2Z'),
        stroke([post, 'M22 14V20'], 2.38)
      ),
      stroke(split, 1.94)
    )
  );
  add('bed-double bed-single', 'layered', ([, head, divider], { name }) => {
    const single = name === 'bed-single';
    const x = single ? 3 : 2;
    return layer(
      single ? solid(head) : cut(solid(head), stroke(divider, 1.83)),
      union(
        box(x - 0.75, 9.6, 25.5 - 2 * x, 8.73, 2.2),
        stroke([`M${x + 0.4} 16V20`, `M${23.6 - x} 16V20`], 2.29)
      )
    );
  });
  add('blinds', 'layered', (p) =>
    union(solid(p[6]), stroke(p.slice(0, 6), 2.33))
  );
  add('faucet', 'cutout', ([l, handle, r, line, bar, body, knob]) =>
    cut(
      union(solid([l, r, body, knob]), stroke([bar, handle], 2.32)),
      stroke(line, 1.72)
    )
  );
  add('heater', 'layered', ([a, b, c, d, e, f, g, body, l, r]) =>
    layer(
      cut(
        union(solid(body), stroke([l, r], 2.25)),
        stroke([c, d, e, f, g], 1.98)
      ),
      stroke([a, b], 2.16),
      1.24
    )
  );
  add('lamp', 'layered', ([stem, shade, base]) =>
    union(solid([shade, base]), stroke(stem, 2.6))
  );
  add('lamp-ceiling', 'layered', ([stem, bulb, shade]) =>
    layer(solid(bulb), union(solid(shade), stroke(stem, 2.44)), 1.21)
  );
  add('lamp-desk', 'layered', ([shade, , base, arm]) =>
    cut(
      union(solid([shade, base]), stroke(arm, 2.4)),
      stroke('M15.2 3.8L9.8 9.2', 1.82)
    )
  );
  add('lamp-floor', 'layered', ([stem, shade, base]) =>
    union(solid(shade), stroke([stem, base], 2.46))
  );
  add('lamp-wall-down lamp-wall-up', 'layered', ([shade, base, stem]) =>
    union(solid([shade, base]), stroke(stem, 2.48))
  );
  add('microwave', 'cutout', ([body, window, panel, l, r]) =>
    cut(
      union(solid(body), stroke([l, r], 2.5)),
      solid(window, 0.23),
      stroke(panel, 2.04)
    )
  );
  add('mirror-rectangular', 'cutout', ([a, b, face]) =>
    cut(solid(face), stroke([a, b], 2.15))
  );
  add('mirror-round', 'cutout', ([a, stem, b, foot, face]) =>
    cut(union(solid(face), stroke([stem, foot], 2.4)), stroke([a, b], 1.95))
  );
  add('refrigerator', 'cutout', ([body, seam, handle]) =>
    cut(solid(body), stroke([seam, handle], 2.11))
  );
  add('rocking-chair', 'stroke', ([l, rocker, seat, r]) =>
    union(stroke([l, r, rocker], 2.36), stroke(seat, 3.07))
  );
  add('shelving-unit', 'layered', ([a, b, ...lines]) =>
    union(solid([a, b]), stroke(lines, 2.25))
  );
  add('shower-head', 'layered', ([pipe, bulb, rim, ...drops]) =>
    union(solid(bulb), stroke([pipe, rim], 2.31), stroke(drops, 2.59))
  );
  add('soap-dispenser-droplet', 'layered', ([button, pump, drop]) =>
    layer(
      union(
        stroke([button, pump], 2.18),
        box(7.35, 5.35, 6.3, 7, 1.65),
        box(3.35, 9.35, 14, 12.3, 2.65)
      ),
      solid(drop)
    )
  );
  add('spotlight', 'layered', ([a, b, c, head, stem]) =>
    union(solid(head), stroke([a, b, c, stem], 2.33))
  );
  add('toilet', 'layered', ([bowl, tank]) =>
    layer(solid(tank + 'H3Z'), solid(bowl + 'H6Q3 18 3 12Z'))
  );
  add('towel-rack', 'redrawn', ([a, , b]) =>
    union(
      layer(
        union(box(3.35, 2.35, 9.4, 16.3, 2.65), stroke(b, 2.25)),
        box(8.35, 2.35, 12.3, 19.3, 1.65)
      ),
      stroke(a, 2.25)
    )
  );
  add('washing-machine', 'cutout', ([line, button, body, drum, wave]) =>
    union(
      cut(solid(body), stroke([line, button], 2.11), solid(drum, 0.37)),
      solid(wave + 'A5 5 0 0 1 12 18Z', -1.07)
    )
  );
}
