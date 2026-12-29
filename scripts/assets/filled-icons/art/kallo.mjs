import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../geometry/geometry.mjs';

const pencil = (body) =>
  cut(solid(body, 0.82), stroke('M13.7 3.7L20.3 10.3', 1.9));

export function kallo(add) {
  add('house', 'redrawn', ([, wall]) =>
    cut(solid(wall, 0.8), box(8.9, 12.15, 6.2, 11.5, 1.25))
  );
  add('apple', 'redrawn', ([, body]) =>
    union(solid(body, 0.68), stroke('M11.85 7V3.7Q11.85 2 13.65 2', 2.05))
  );
  add('pencil-line', 'redrawn', ([line, , body]) =>
    union(pencil(body), stroke(line, 2.35))
  );
  add('pencil', 'redrawn', ([body]) => pencil(body));
  add('users', 'redrawn', () =>
    union(
      oval(8.85, 7, 4.8),
      'M1.2 19a5 5 0 0 1 5-5h5.3a5 5 0 0 1 5 5v1.65c0 .64-.51 1.15-1.15 1.15h-13A1.15 1.15 0 0 1 1.2 20.65Z',
      'M15.02 3.3Q14.6 2.4 15.6 2.4A4.6 4.6 0 1 1 15.6 11.6Q14.6 11.6 15.02 10.7A7.15 7.15 0 0 0 15.02 3.3Z',
      'M17.55 15.48Q16.6 14.17 18 14.22A5.06 5.06 0 0 1 22.85 19.28V20.65A1.15 1.15 0 0 1 21.7 21.8H18.55V19Q18.55 17.03 17.55 15.48Z'
    )
  );
  add('users-round', 'redrawn', () =>
    layer(
      union(
        oval(16, 8, 5.05),
        'M7.2 20.6A7.8 7.3 0 0 1 22.8 20.6Q22.8 21.8 21.6 21.8H8.4Z'
      ),
      union(
        oval(9.5, 7.95, 5.25),
        'M1.1 20.6A8.4 6 0 0 1 17.9 20.6Q17.9 21.8 16.7 21.8H2.3Q1.1 21.8 1.1 20.6Z'
      )
    )
  );
  add('beef', 'redrawn', ([steak, , bone]) =>
    union(
      cut(solid(steak, 0.68), solid(bone, 0.05)),
      'M5.3 20.32C10.25 20.2 16.82 17.84 20.26 13.76Q21.16 12.7 21.05 14.4C20.28 19.2 11.54 22.8 7.04 22.8Q4.94 22.8 4.65 21.05Q4.54 20.35 5.3 20.32Z'
    )
  );
  add('beer', 'layered', ([handle, a, b, foam]) =>
    layer(
      cut(
        union(box(4.1, 6, 13.8, 16.65, 2.7), stroke(handle, 2.4)),
        stroke([a, b], 1.8)
      ),
      solid(foam, 0.7)
    )
  );
  add('cookie', 'cutout', (p) =>
    union(
      cut(solid(p[1]), stroke([p[0], p[2], p[3], ...p.slice(7)], 2.45)),
      stroke(p.slice(4, 7), 2.55)
    )
  );
  add('cooking-pot', 'layered', ([rim, bowl, lid, grip]) =>
    union(solid(bowl), stroke([rim, lid, grip], 2.45))
  );
  add('drumstick', 'layered', ([meat, bone]) =>
    layer(solid(bone, 0.72), solid(meat, 0.67), 1.25)
  );
  add('pizza', 'cutout', ([, , crust, , slice]) =>
    cut(
      solid(slice),
      stroke(crust, 1.75),
      oval(11, 14.4, 1.55),
      oval(16.8, 17.8, 1.6),
      oval(18.95, 10.1, 2.45)
    )
  );
  add('sprout', 'redrawn', ([, leaf, soil]) =>
    union(
      'M13.45 9.65V7A4.7 4.7 0 0 1 18.15 2.3H20Q20.8 2.3 20.8 3.1V5A4.8 4.8 0 0 1 16 9.8Z',
      solid(leaf),
      stroke('M15.5 8.8Q10.9 11 12.65 15.9Q13.7 18.9 11.8 21', 2.25),
      stroke(soil, 2.4)
    )
  );
  add('utensils', 'redrawn', ([fork]) =>
    union(
      stroke(fork, 2.25),
      stroke('M7 2V9', 2.15),
      box(3.35, 7.6, 7.3, 4.8, 2),
      box(5.4, 9, 3.2, 14, 1.6),
      'M21.95 2.35Q21.95 .75 20.34 1.32C15.6 2.96 14.95 8.1 14.95 13A2.75 2.75 0 0 0 17.7 15.75H18.65V21.35A1.65 1.65 0 0 0 21.95 21.35Z'
    )
  );
  add('utensils-crossed', 'layered', ([fork, knife]) =>
    layer(
      union(
        stroke(fork, 2.25),
        stroke('M19 5L2.1 21.8', 2.65),
        stroke('M14 6l4 4', 3.2)
      ),
      union(
        solid(knife.split('Z')[0] + 'Z', 0.8),
        stroke('M13 13L21.8 21.8', 2.85)
      ),
      1.28
    )
  );
  add('wheat', 'redrawn', () =>
    union(
      stroke('M2 22l14-14', 2.1),
      'M16.2 7.8V5.7Q16.2 1.45 20.45 1.45H22.55V3.55Q22.55 7.8 18.3 7.8Z',
      ...[0, 4.55, 9.1].flatMap((d) => [
        `M${4 + d} ${18 - d}q-3.6-3.8-.65-7.45q.6-.75 1.2 0q3.15 3.65.5 7.45Z`,
        `M${6 + d} ${20 - d}q3.8 3.6 7.45.65q.75-.6 0-1.2q-3.65-3.15-7.45-.5Z`,
      ])
    )
  );
}
