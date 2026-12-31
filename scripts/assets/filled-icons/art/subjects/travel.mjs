import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function travel(add) {
  add('anchor', 'layered', ([stem, base, bar, ring]) =>
    union(solid(ring, 0.9), stroke([stem, base, bar], 2.55))
  );
  add('binoculars', 'cutout', ([hinge, l, a, line, b, r]) =>
    cut(union(solid([l, a, b, r]), stroke(hinge, 2.55)), stroke(line, 1.88))
  );
  add('earth', 'cutout', ([a, b, c, disc]) =>
    cut(solid(disc), stroke([a, b, c], 1.94))
  );
  add('earth-lock', 'layered', (p) =>
    layer(add.base('earth'), union(solid(p[5]), stroke(p[4], 2.08)))
  );
  add('ferris-wheel', 'layered', ([hub, ...lines]) =>
    union(solid(hub, 0.88), stroke(lines, 2.27))
  );
  add('land-plot', 'layered', ([, ground, a, b]) =>
    layer(
      cut(solid(ground + 'L12 10Z'), stroke([a, b], 1.67)),
      union(stroke('M12 2V12', 2.21), solid('M12 2L18 5L12 8Z', 0.74))
    )
  );
  add('life-buoy', 'cutout', ([ring, a, b, c, d, hole]) =>
    cut(solid(ring), solid(hole, 0.36), stroke([a, b, c, d], 1.98))
  );
  add('map', 'cutout', ([body, l, r]) =>
    cut(solid(body), stroke([l, r], 1.97))
  );
  add.overlay('map', { minus: [2], plus: [2, 3] });
  add('milestone signpost', 'layered', ([a, b, sign]) =>
    union(solid(sign), stroke([a, b], 2.62))
  );
  add('parasol', 'layered', ([stem, shade, line]) =>
    union(solid(shade), stroke([stem, line], 2.47))
  );
  add('park', 'layered', ([seat, tree, l, r, back, , , sun]) =>
    layer(
      union(solid([tree + 'L12 16Z', sun]), stroke('M8 15V20', 2.29)),
      stroke([seat, l, r, back], 2.17),
      1.26
    )
  );
  add('parking-meter', 'cutout', ([line, stem, pole, meter, glass]) =>
    cut(
      union(solid(meter), stroke(pole, 2.52)),
      stroke([line, stem], 2.03),
      solid(glass, 0.54)
    )
  );
  add('radar', 'layered', ([a, b, c, d, e, f, center, arm]) =>
    union(solid(center), stroke([a, b, c, d, e, f, arm], 2.22))
  );
  add('road', 'cutout', ([a, b, c, body]) =>
    cut(solid(body), stroke([a, b, c], 2.04))
  );
  add('roller-coaster', 'stroke', (p) =>
    union(stroke(p.slice(0, -1), 2.12), stroke(p.at(-1), 2.62))
  );
  add('route', 'layered', ([l, line, r]) =>
    union(solid([l, r], 0.87), stroke(line, 2.54))
  );
  add('ship-wheel', 'layered', ([wheel, ...spokes]) =>
    union(stroke([wheel, ...spokes], 2.32), oval(12, 12, 3.16))
  );
  add('signpost-big', 'layered', ([l, r, post, foot]) =>
    layer(solid([l, r]), union(solid(post), stroke(foot, 2.29)), 1.22)
  );
  add('siren', 'cutout', ([light, base, ...rays]) =>
    union(
      layer(cut(solid(light), stroke(rays.at(-1), 2.11)), solid(base), 1.25),
      stroke(rays.slice(0, -1), 2.36)
    )
  );
  add('tent', 'redrawn', () =>
    cut(
      union(
        solid('M3.8 21L12 6L20.2 21Z'),
        stroke(['M10.2 3L13 8', 'M13.8 3L11 8', 'M2 21H22'], 2.38)
      ),
      solid('M8.45 23L12 15L15.55 23Z', 0.41)
    )
  );
  add('tent-tree', 'cutout', ([sun, l, r, stem, canvas, a, b]) =>
    cut(
      union(solid([sun, canvas]), stroke([l, r, stem], 2.26)),
      stroke([a, b], 1.88)
    )
  );
  add('tower-control', 'cutout', ([deck, , , l, r, antenna, bar]) =>
    layer(
      box(7.35, 12, 9.3, 10.7, 1.22),
      cut(
        union(solid(deck), stroke([antenna, bar], 2.13)),
        stroke([l, r], 1.86)
      )
    )
  );
  add('traffic-cone', 'layered', ([l, base, cone, h]) =>
    layer(solid(base), cut(solid(cone), stroke([l, h], 1.81)))
  );
}
