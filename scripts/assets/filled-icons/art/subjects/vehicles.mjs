import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

function wheels(body, paths) {
  return layer(body, solid(paths, 0.59), 1.29);
}

function truck(a, b) {
  return wheels(
    cut(
      union(box(1.35, 3.35, 13.1, 15.3, 2.64), solid('M13 8H18L22 13V18H13Z')),
      stroke('M14 8V17', 1.8)
    ),
    [a, b]
  );
}

export function vehicles(add) {
  add('ambulance', 'cutout', ([h, , , v, , a, b]) =>
    cut(truck(a, b), stroke([v, h], 2.08))
  );
  add('bike', 'layered', ([a, b, head, body]) =>
    union(solid([a, b], 0.49), solid(head, 1.42), stroke(body, 2.36))
  );
  add('bus', 'cutout', ([l, r, line, body, a, , b]) =>
    wheels(cut(solid(body), stroke([l, r, line], 1.85)), [a, b])
  );
  add('bus-front', 'cutout', ([l, slot, r, body, line, a, b, c, d]) =>
    cut(
      union(solid(body), stroke([l, r, c, d], 2.49)),
      stroke([a, b], 2.49),
      stroke([slot, line], 1.91)
    )
  );
  add('cable-car', 'cutout', ([a, b, wire, pole, body, ...lines]) =>
    union(
      stroke([a, b], 2.58),
      stroke([wire, pole], 2.27),
      cut(solid(body), stroke(lines, 1.75))
    )
  );
  add('car', 'layered', ([body, a, , b]) => wheels(solid(body), [a, b]));
  add('car-battery', 'cutout', ([h, v, l, minus, r, casing]) =>
    cut(union(solid(casing), stroke([l, r], 2.53)), stroke([h, v, minus], 2.09))
  );
  add('car-front', 'layered', ([top, a, b, body, l, r]) =>
    layer(
      solid(top),
      cut(union(solid(body), stroke([l, r], 2.63)), stroke([a, b], 2.59)),
      1.33
    )
  );
  add('car-taxi-front', 'layered', ([sign]) =>
    layer(add.base('car-front'), stroke(sign, 2.36), 1.09)
  );
  add('caravan', 'cutout', ([shell, window, , wheel]) =>
    wheels(
      cut(
        union(solid(shell), stroke('M15 19H22V17', 2.09)),
        solid(window, 0.17),
        box(10.45, 8.77, 4.06, 11, 1)
      ),
      wheel
    )
  );
  add('container', 'cutout', ([body, ...lines]) =>
    cut(solid(body), stroke(lines, 1.8))
  );
  add('engine', 'layered', (p) =>
    union(solid(p[4]), stroke(p.slice(0, 4), 2.45))
  );
  add('ev-charger fuel', 'cutout', ([hose, body, base, ...marks]) =>
    cut(union(solid(body), stroke([hose, base], 2.37)), stroke(marks, 1.97))
  );
  add('forklift', 'layered', ([, fork, lift, cabin, , r, l]) =>
    union(
      wheels(
        union(box(2.35, 11.5, 14.6, 8, 2.35), stroke([cabin, lift], 2.23)),
        [l, r]
      ),
      stroke(fork, 2.35)
    )
  );
  add('helicopter', 'redrawn', ([l, , r, body, tail, rotor, base, beam]) =>
    cut(
      union(
        solid(body),
        stroke([l, r, tail, rotor, base, beam, 'M14 3V9'], 2.12)
      ),
      stroke('M14 7V11Q14 13 16 13H22', 1.84)
    )
  );
  add('kayak', 'layered', ([a, hull, shaft, b]) =>
    layer(solid(hull), union(solid([a, b]), stroke(shaft, 2.08)))
  );
  add('motorbike', 'layered', ([a, seat, b, l, r]) =>
    union(solid([l, r, seat]), stroke([a, b], 2.44))
  );
  add('plane-landing plane-takeoff', 'layered', ([runway, plane]) =>
    union(solid(plane), stroke(runway, 2.43))
  );
  add('rocket', 'layered', ([a, fire, body, b]) =>
    union(
      layer(
        solid([a, b], 0.79),
        cut(solid(body, 0.72), oval(16.3, 7.7, 1.98)),
        1.22
      ),
      solid(fire)
    )
  );
  add('sailboat', 'cutout', ([, hull, sail]) =>
    union(
      solid(hull),
      stroke('M10 13V17', 2.36),
      cut(solid(sail), stroke('M10 1V14', 1.7))
    )
  );
  add('scooter', 'layered', ([handle, deck, a, b]) =>
    union(solid([a, b]), stroke([handle, deck], 2.56))
  );
  add('ship ship-cargo', 'layered', ([a, b, deck, hull, wave], { name }) => {
    const cargo = name === 'ship-cargo';
    const upper = union(solid(deck), stroke(cargo ? b : a, 2.28));
    const prow = cut(solid(hull), stroke(cargo ? a : b, 1.91));
    return layer(layer(upper, prow, 1.27), stroke(wave, 2.2), 1.37);
  });
  add('tractor', 'layered', ([hood, , exhaust, frame, post, hub, rail, l, r]) =>
    layer(
      union(solid(hood + 'L8 18Z'), stroke([exhaust, frame, post, rail], 2.23)),
      cut(solid([l, r]), stroke(hub, 2.57)),
      1.19
    )
  );
  add('trailer', 'cutout', ([a, b, , hook, c, wheel]) =>
    wheels(
      cut(
        union(box(1.35, 5.35, 17.3, 12.3, 2.65), stroke(hook, 2.16)),
        stroke([a, b, c], 1.9)
      ),
      wheel
    )
  );
  add('train-front', 'cutout', ([window, l, r, body, a, b]) =>
    cut(
      union(solid(body), stroke([a, b], 2.41)),
      solid(window, 0.06),
      stroke([l, r], 2.07)
    )
  );
  add('train-front-tunnel', 'cutout', ([tunnel, window, a, b, body, l, r]) =>
    cut(
      union(solid(body), stroke([l, r, tunnel], 2.27)),
      solid(window, 0.04),
      stroke([a, b], 2.09)
    )
  );
  add('train-track', 'stroke', (p) => stroke(p, 2.48));
  add('tram-front', 'cutout', ([body, h, v, l, r, a, b]) =>
    cut(
      union(solid(body), stroke([l, r], 2.36)),
      stroke([h, v], 1.84),
      stroke([a, b], 2.5)
    )
  );
  add('truck', 'layered', (p) => truck(p[3], p[4]));
  add('truck-electric', 'layered', (p) =>
    layer(add.base('truck'), stroke(p[4], 2.05))
  );
  add('van', 'redrawn', ([, , , a, b]) =>
    wheels(
      cut(
        solid('M2 18V8Q2 6 4 6H16Q18 6 18.4 7.8L19.57 12L22 13.81V18Z'),
        stroke('M13 6V11Q13 12 14 12H20', 1.93)
      ),
      [a, b]
    )
  );
}
