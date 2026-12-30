import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

function archive(lid) {
  return layer(box(3.35, 6, 17.3, 15.65, 2.65), solid(lid));
}

function caseWithStraps(body, height) {
  return cut(
    union(stroke('M8 6V4Q8 2 10 2H14Q16 2 16 4V6', 2.15), solid(body)),
    stroke(['M8 6V' + height, 'M16 6V' + height], 1.92)
  );
}

const wallet =
  'M2.35 5.4Q2.35 2.35 5.4 2.35H18.5Q20 2.35 20 3.85V6.35Q21.65 6.4 21.65 9V19Q21.65 21.65 19 21.65H5Q2.35 21.65 2.35 19Z';

export function commerce(add) {
  add('archive', 'cutout', ([lid]) =>
    cut(archive(lid), stroke('M10 13.4h4', 2.16))
  );
  add('archive-restore', 'layered', ([lid, , , a, b]) =>
    layer(archive(lid), stroke([a, b], 2.22))
  );
  add('archive-x', 'cutout', ([lid, , a, b]) =>
    cut(archive(lid), stroke([a, b], 2.09))
  );
  add('backpack', 'cutout', ([body, top, zip, pouch, handle]) =>
    cut(
      union(solid(body), stroke(handle, 2.27)),
      stroke([top, zip, pouch], 1.73)
    )
  );
  add('baggage-claim', 'cutout', ([cart, handle, bag, a, b]) =>
    union(
      stroke(cart, 2.24),
      solid([a, b]),
      cut(
        union(solid(bag), stroke(handle, 1.95)),
        stroke(['M12 6v9', 'M17 6v9'], 1.63)
      )
    )
  );
  add('banknote', 'cutout', ([bill, center, dots]) =>
    cut(solid(bill), solid(center, 0.72), stroke(dots, 2.28))
  );
  add.overlay('banknote', {
    'arrow-down': [1, 3],
    'arrow-up': [2, 3],
    check: [1],
    x: [1, 3],
  });
  add('box package', 'cutout', ([body, ...lines], { name }) =>
    cut(solid(body), stroke(lines, name === 'box' ? 2.12 : 1.83))
  );
  add('boxes', 'layered', (p) => {
    const cube = (i) =>
      cut(solid(p[i], 0.55), stroke(p.slice(i + 1, i + 4), 1.53));
    return layer(layer(cube(0), cube(4), 1.29), cube(8), 1.29);
  });
  add('briefcase', 'cutout', ([, body]) => caseWithStraps(body, 21));
  add('briefcase-business', 'cutout', ([clasp, handle, seam, body]) =>
    cut(
      union(solid(body), stroke(handle, 2.3)),
      stroke(seam, 1.86),
      stroke(clasp, 2.6)
    )
  );
  add('briefcase-conveyor-belt', 'cutout', (p) =>
    union(stroke(p.slice(0, 5), 2.13), caseWithStraps(p[6], 17))
  );
  add('briefcase-medical', 'cutout', ([a, b, handle, l, r, body]) =>
    cut(union(solid(body), stroke(handle, 2.24)), stroke([a, b, l, r], 1.95))
  );
  add.overlay('briefcase', { plus: [2, 3] });
  add('coins', 'layered', ([, top, lower, coin]) =>
    layer(
      cut(oval(8, 16, 6.65), stroke(lower, 1.93)),
      cut(solid(coin), stroke(top, 1.93))
    )
  );
  add('credit-card-reader', 'layered', ([light, card, slot, stripe]) =>
    layer(stroke(slot, 2.46), cut(solid(card), stroke([light, stripe], 2.07)))
  );
  add('currency', 'layered', ([body, ...corners]) =>
    union(solid(body), stroke(corners, 2.52))
  );
  add('gift', 'cutout', ([ribbon, body, bow, lid]) =>
    cut(
      union(layer(solid(body), solid(lid)), stroke(bow, 2.24)),
      stroke(ribbon, 1.9)
    )
  );
  add('handbag', 'cutout', ([bag, handle]) =>
    cut(
      union(solid(bag), stroke(handle, 2.4)),
      stroke(['M8 8.1v3', 'M16 8.1v3'], 2.08)
    )
  );
  add('id-card', 'redrawn', (p) =>
    cut(
      solid(p[4]),
      oval(8.8, 11, 2.81),
      oval(8.8, 19, 4.66, 3.52),
      stroke(p.slice(1, 3), 2)
    )
  );
  add('id-card-lanyard', 'redrawn', () =>
    layer(
      cut(
        box(4.35, 3.65, 15.3, 19, 2.65),
        oval(12, 13.6, 2.9),
        oval(12, 22, 4.7, 3.85)
      ),
      stroke('M9 2L12 8L15 2', 2.25)
    )
  );
  add('inbox', 'cutout', ([rim, body]) => cut(solid(body), stroke(rim, 2.05)));
  add('luggage', 'layered', (p) =>
    layer(caseWithStraps(box(4, 6, 16, 13.2, 2), 20), solid(p.slice(3)), 1.48)
  );
  add('package-2', 'cutout', ([v, body, h]) =>
    cut(solid(body), stroke([v, h], 2.02))
  );
  add.overlay('package', { check: [1], minus: [1], plus: [1, 2], x: [1, 2] });
  add('package-search', 'layered', () =>
    union(
      'M1.48 7.11L10.17 12.04V22.01L2.83 17.86Q1.48 17.09 1.48 15.53Z',
      'M2.32 5.33L5.87 3.46L14.62 8.26L11.17 10.24Z',
      'M7.83 2.32L9.81 1.31Q11.17 .56 12.52 1.31L20.02 5.33L16.6 7.18Z',
      cut('M12.17 12.04L20.89 7.11V16H12.17Z', oval(17.68, 17.39, 5.91)),
      cut(
        union(
          oval(17.68, 17.39, 4.19),
          stroke('M19.96 19.67L22.04 21.75', 2.4)
        ),
        oval(17.68, 17.39, 2.18)
      )
    )
  );
  add('package-open', 'layered', ([seam, l, body, r]) =>
    layer(
      cut(solid(body), stroke(seam, 1.8)),
      cut(solid([l, r]), 'M7.6 8.43L12 5.94L16.4 8.43L12 10.92Z'),
      1.34
    )
  );
  add('paper-bag', 'redrawn', ([bag]) =>
    cut(
      union(solid(bag), solid('M6 3H18Q20 3 21 7H6Z')),
      stroke(['M5.3 4L8 11V22', 'M8 3L10 7H22'], 1.83)
    )
  );
  add('piggy-bank', 'cutout', ([body, eye, tail]) =>
    cut(union(solid(body), stroke(tail, 2.26)), stroke(eye, 2.58))
  );
  add('shopping-bag', 'cutout', ([handle, seam, bag]) =>
    cut(solid(bag), stroke([handle, seam], 2.03))
  );
  add('shopping-basket', 'cutout', ([a, l, rim, basket, line, r, b]) =>
    cut(
      union(solid(basket), stroke([rim, l, r], 2.37)),
      stroke([a, b, line], 1.77)
    )
  );
  add('shopping-cart', 'layered', ([frame, basket, a, b]) =>
    union(stroke(frame, 2.3), solid([basket, a, b]))
  );
  add.overlay('shopping-cart', { plus: [0, 1], minus: [0] });
  add('tag', 'cutout', ([body, hole]) => cut(solid(body), solid(hole, 1.13)));
  add.overlay('tag', { plus: [0, 2], x: [1, 2] });
  add('tags', 'layered', ([tag, back, hole]) =>
    union(stroke(back, 2.51), cut(solid(tag), solid(hole, 1.06)))
  );
  add(
    'ticket ticket-check ticket-minus ticket-percent ticket-plus ticket-slash ticket-x',
    'cutout',
    ([body, ...marks]) => cut(solid(body), stroke(marks, 2.19))
  );
  add('tickets tickets-plane', 'layered', (p) =>
    layer(
      solid(p.at(-5)),
      cut(
        solid(p.at(-1)),
        stroke(p.slice(-4, -1), 1.93),
        ...(p.length > 5 ? [stroke(p.slice(0, 2), 1.75)] : [])
      )
    )
  );
  add('vault', 'cutout', ([body, ...spokes]) =>
    cut(
      solid(body),
      stroke(spokes.slice(0, -1), 1.84),
      solid(spokes.at(-1), 0.79)
    )
  );
  add('wallet-cards', 'cutout', ([pocket, slot, body]) =>
    cut(solid(body), stroke([pocket, slot], 1.93))
  );
  add('wallet wallet-minimal', 'redrawn', (_, { name }) =>
    cut(
      wallet,
      stroke('M5.75 6.8H21', 1.74),
      name === 'wallet'
        ? box(14.72, 11.3, 8.8, 5.7, 2.8)
        : oval(16.85, 14, 1.37)
    )
  );
}
