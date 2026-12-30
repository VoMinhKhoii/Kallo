import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

function greens(leaf) {
  return cut(solid(leaf.replace(/l4-4$/, '')), stroke('M12 12l4-4', 1.64));
}

export function food(add) {
  add('banana', 'layered', ([peel, fruit]) =>
    layer(stroke(peel, 2.78), solid(fruit), 1.22)
  );
  add('barrel', 'cutout', ([a, b, body, c, d]) =>
    cut(solid(body), stroke([a, b, c, d], 1.72))
  );
  add(
    'bean bottle-wine chef-hat glass-water leafy-green',
    'cutout',
    ([body, line]) => cut(solid(body), stroke(line, 2.03))
  );
  add('blender', 'layered', ([base, , , water, handle, power]) =>
    layer(
      union(
        stroke(handle, 2.3),
        cut(solid('M7 2H17L16 14H8Z'), stroke(water, 1.9))
      ),
      cut(solid(base), stroke(power, 2.56))
    )
  );
  add('broccoli', 'layered', ([a, stem, b, top]) =>
    layer(
      solid(stem, 0.8),
      cut(solid(top + 'L11 14Z'), stroke([a, b], 1.82)),
      1.32
    )
  );
  add('cake', 'cutout', ([body, cream, stand, ...candles]) =>
    cut(
      union(solid(body), stroke([stand, ...candles], 2.38)),
      stroke(cream, 1.82)
    )
  );
  add('cake-slice', 'layered', ([a, b, body, berry]) =>
    layer(cut(solid(body), stroke([a, b], 1.85)), solid(berry, 0.85), 1.25)
  );
  add('can', 'layered', ([body, lid, edge, label]) =>
    layer(
      union(cut(solid(body), stroke(label, 1.84)), stroke(edge, 2.08)),
      solid(lid)
    )
  );
  add('can-soda', 'redrawn', ([, , , lower, upper]) =>
    cut(
      solid('M7 2H17L19 5.4V18.6L17 22H7L5 18.6V5.4Z'),
      stroke([upper, lower], 1.84)
    )
  );
  add('candy', 'layered', ([a, b, l, body, r]) =>
    layer(solid([l, r]), cut(solid(body), stroke([a, b], 1.7)), 1.33)
  );
  add('candy-cane', 'cutout', ([a, b, c, body, d]) =>
    cut(solid(body), stroke([a, b, c, d], 1.84))
  );
  add('carrot', 'layered', ([root, leaves, line]) =>
    layer(
      solid(leaves, 0.85),
      cut(
        solid(root.replace(/l-3-3$/, '')),
        stroke(['M15 16l-3-3', line], 1.93)
      ),
      1.08
    )
  );
  add('carton', 'redrawn', () =>
    cut(
      solid(
        'M8 6V3Q8 2 9 2H15Q16 2 16 3V6L19 10V20Q19 22 17 22H7Q5 22 5 20V10Z'
      ),
      stroke(['M5 10H13L16 6H8', 'M13 10V22'], 1.72)
    )
  );
  add('cherry', 'layered', ([left, right, stem, leaf]) =>
    union(
      layer(solid(right), solid(left), 1.27),
      stroke(stem, 2.12),
      solid(leaf, 0.5)
    )
  );
  add('citrus', 'cutout', ([slice, ...lines]) =>
    cut(solid(slice, 0.83), stroke(lines, 1.65))
  );
  add('coffee', 'redrawn', ([a, b, , c]) =>
    union(
      stroke([a, b, c, 'M16 8H18A4 4 0 1 1 18 16H16'], 2.38),
      solid('M4 8H16Q17 8 17 9V17A4 4 0 0 1 13 21H7A4 4 0 0 1 3 17V9Q3 8 4 8Z')
    )
  );
  add('croissant', 'layered', ([l, r, a, b, center]) =>
    layer(layer(solid([a, b]), solid([l, r]), 1.35), solid(center), 1.4)
  );
  add('cup-soda', 'cutout', ([body, lid, water, straw]) =>
    cut(union(solid(body), stroke([lid, straw], 2.35)), stroke(water, 1.95))
  );
  add('cupcake', 'layered', ([a, l, b, wrapper, r, c, berry]) =>
    layer(
      layer(solid(l + r.replace(/^M/, 'L') + 'Z'), solid(berry), 1.3),
      cut(solid(wrapper), stroke([a, b, c], 1.7)),
      1.35
    )
  );
  add('dessert', 'layered', ([frosting, bottom, cherry]) =>
    layer(
      layer(solid(bottom), solid(frosting, 0.45), 1.22),
      solid(cherry, 0.65),
      1.27
    )
  );
  add('donut', 'cutout', ([body, hole]) => cut(solid(body), solid(hole, 0.42)));
  add('egg-fried', 'cutout', ([yolk, body]) =>
    cut(solid(body), solid(yolk, 0.28))
  );
  add('fish', 'cutout', ([body, , gill, tail, top, lower]) =>
    cut(
      solid([body, tail, top, lower]),
      stroke(gill, 1.85),
      oval(18.35, 12, 1.26)
    )
  );
  add('fish-symbol', 'silhouette', ([fish]) => solid(fish + 'L2 16Z', 0.77));
  add('grape', 'redrawn', ([stem]) =>
    union(
      stroke(stem, 2.1),
      ...[
        [8, 6.9],
        [14.4, 5.2],
        [18.9, 9.8],
        [12.55, 11.55],
        [6.2, 13.3],
        [17, 16],
        [10.6, 17.95],
        [4.25, 19.75],
      ].map(([x, y]) => oval(x, y, 2.63))
    )
  );
  add('groceries', 'layered', ([handle, leaf, bag, fruit]) =>
    layer(
      layer(solid(fruit + 'L10 11Z'), greens(leaf)),
      cut(solid(bag), stroke(handle, 2.08))
    )
  );
  add('ham', 'layered', ([body, end, bone, mark]) =>
    layer(
      layer(solid(bone, 0.87), solid(body + 'Z'), 1.19),
      cut(solid(end), stroke(mark, 2.2)),
      1.42
    )
  );
  add('hamburger', 'redrawn', ([, bun, bottom]) =>
    layer(
      solid([bun, bottom]),
      union(
        box(1.2, 12, 21.6, 3.5, 1.75),
        'M9 15L13 17.9Q14 18.6 14.9 17.6L17.3 15Z'
      ),
      1.43
    )
  );
  add('hop', 'redrawn', ([, cap, , , , , stem]) =>
    union(
      solid(cap, 0.4),
      stroke(stem, 2.34),
      'M13.92 8.6Q17.44 8.22 19.67 7.22Q20.98 8.73 21.76 10.57Q22.16 11.64 21.07 11.64Q17.49 11.61 14.25 10.42Z',
      'M8.6 13.92Q8.22 17.44 7.22 19.67Q8.73 20.98 10.57 21.76Q11.64 22.16 11.64 21.07Q11.61 17.49 10.42 14.25Z',
      'M14.01 12.39Q15.35 12.88 16.75 13.08Q17.79 17.32 16.63 17.32Q14.86 17.32 13.08 16.75Q12.88 15.35 12.39 14.01Q13.65 13.65 14.01 12.39Z',
      'M18.73 13.36L21.33 13.5Q22.2 13.53 22.38 14.41L22.72 17.02L19.17 16.7Z',
      'M13.36 18.73L13.5 21.33Q13.53 22.2 14.41 22.38L17.02 22.72L16.7 19.17Z',
      'M18.52 18.52L22.09 18.88Q22.52 20.07 22.65 21.51Q22.78 22.78 21.51 22.65Q20.07 22.52 18.88 22.09Z'
    )
  );
  add('ice-cream-bowl', 'redrawn', () =>
    layer(
      layer(
        oval(12, 6.6, 4.32),
        union(oval(7.4, 10.25, 3.83), oval(16.6, 10.25, 3.83)),
        1.13
      ),
      union(
        solid('M4 11.65H20C20 19.1 4 19.1 4 11.65Z'),
        stroke(['M12 16V21', 'M8 21H16'], 2.32)
      )
    )
  );
  add('ice-cream-cone', 'layered', ([cone, scoop, rim]) =>
    layer(solid(cone), solid([scoop, rim]))
  );
  add('lollipop', 'cutout', ([body, stick, swirl]) =>
    cut(union(solid(body), stroke(stick, 2.68)), stroke(swirl, 1.97))
  );
  add('martini', 'layered', ([cup, ...stem]) =>
    union(solid(cup), stroke(stem, 2.55))
  );
  add('milk', 'cutout', ([lid, body, water]) =>
    cut(union(solid(body), stroke(lid, 2.42)), stroke(water, 1.93))
  );
  add('nut', 'layered', ([body, cap, stem]) =>
    layer(solid(body), union(solid(cap), stroke(stem, 2.38)))
  );
  add('popcorn', 'layered', ([corn, a, b, body]) =>
    layer(solid(corn), cut(solid(body), stroke([a, b], 1.85)), 1.31)
  );
  add('popsicle', 'layered', ([body, stick]) =>
    union(solid(body), stroke(stick, 3.28))
  );
  add('salad', 'layered', ([leaf, bowl, stand]) =>
    layer(
      layer(oval(7.4, 9.5, 4.1), greens(leaf), 1.36),
      union(solid(bowl), stroke(stand, 2.32))
    )
  );
  add('sandwich', 'redrawn', ([top]) =>
    layer(
      union(solid(top), box(1.35, 14.5, 21.3, 5.25, 1.65)),
      union(
        box(1.35, 11.9, 21.3, 2.77, 1.38),
        'M8.9 14L13.1 17.2Q14 18 14.8 16.93L17.15 14Z'
      ),
      1.38
    )
  );
  add('shrimp', 'redrawn', ([antenna, arc, , eye, fin]) =>
    cut(
      union(
        stroke(antenna.split('H8.5')[0], 2.14),
        solid('M19 8V9A7 7 0 0 1 12 16H8.5Q6 18.5 8.5 21A6.5 6.5 0 0 1 8.5 8Z'),
        stroke('M8.5 21L11.1 19.8M8.5 21L11.1 22', 2.2)
      ),
      stroke([arc, fin], 1.62),
      stroke(eye, 2.25)
    )
  );
  add('soup', 'layered', ([a, b, c, bowl, d, stand]) =>
    union(solid(bowl), stroke([a, b, c, d, stand], 2.28))
  );
  add('vegan', 'layered', ([leaf, ring, veins]) =>
    union(solid(leaf, 0.95), stroke([ring, veins], 2.47))
  );
  add('wine', 'cutout', ([foot, level, stem, bowl]) =>
    cut(union(solid(bowl), stroke([foot, stem], 2.4)), stroke(level, 1.92))
  );
}
