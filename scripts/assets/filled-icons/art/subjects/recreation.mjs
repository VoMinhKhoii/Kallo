import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function recreation(add) {
  add('award', 'layered', ([ribbon, medal]) =>
    layer(solid(ribbon), solid(medal), 1.38)
  );
  add('balloon', 'cutout', ([string, shine, balloon]) =>
    cut(union(solid(balloon), stroke(string, 2.21)), stroke(shine, 2.05))
  );
  add('bow-arrow', 'layered', ([tip, l, r, feathers, stem]) =>
    union(solid(feathers), stroke([tip, l, r, stem], 2.55))
  );
  add('chess-bishop', 'layered', ([foot, body, slash, top]) =>
    layer(
      cut(union(solid(body), stroke(top, 2.16)), stroke(slash, 2.07)),
      solid(foot),
      1.31
    )
  );
  add('chess-king', 'layered', ([foot, body, a, b]) =>
    layer(union(solid(body), stroke([a, b], 2.25)), solid(foot), 1.31)
  );
  add('chess-knight', 'redrawn', ([foot, horse, a, b]) =>
    layer(
      cut(
        solid(horse + 'L9.71 12.18L7 18Z'),
        stroke('M7.5 15.5L10.32 12.77', 1.77),
        stroke([a, b], 1.72),
        oval(10.27, 7.6, 1.18)
      ),
      solid(foot),
      1.31
    )
  );
  add('chess-pawn', 'redrawn', ([foot, , line, , head]) =>
    layer(
      union(solid(head), stroke(line, 2.15), solid('M10 10H14L16 18H8Z')),
      solid(foot),
      1.31
    )
  );
  add('chess-queen', 'redrawn', (p) =>
    layer(
      union(
        solid('M4 8L8 11.8L12 5L16 11.8L20 8L17 18H7Z'),
        solid(p.slice(5), 0.53)
      ),
      solid(p[0]),
      1.31
    )
  );
  add('chess-rook', 'redrawn', ([foot]) =>
    layer(
      cut(
        union(box(5.28, 1.35, 13.44, 8.25, 1.18), solid('M8 8H16L17 18H7Z')),
        stroke(['M10 1V4.5', 'M14 1V4.5', 'M5 9H19'], 1.86)
      ),
      solid(foot),
      1.31
    )
  );
  add('club spade', 'layered', ([a, b], { name }) =>
    name === 'club'
      ? union(solid(a), stroke(b, 2.97))
      : union(solid(b), stroke(a, 2.97))
  );
  add('drama', 'layered', ([, l, r, eye, front, mouth, back, smile]) =>
    layer(
      cut(solid(back), stroke([eye, smile], 1.8)),
      cut(solid(front), stroke([l, r, mouth], 1.93)),
      1.26
    )
  );
  add('dumbbell', 'layered', ([a, l, r, b, shaft]) =>
    union(solid([a, b]), stroke([l, r, shaft], 2.75))
  );
  add('ghost', 'cutout', ([a, body, b]) =>
    cut(solid(body), stroke([a, b], 2.54))
  );
  add('goal', 'redrawn', ([flag, , ring]) =>
    layer(
      cut(oval(12, 13, 9.63), stroke(ring, 1.9)),
      union(stroke('M12 2V13', 2.45), solid(flag)),
      1.43
    )
  );
  add('graduation-cap', 'layered', ([cap, cord, body]) =>
    layer(solid(body), union(solid(cap), stroke(cord, 2.3)))
  );
  add('medal', 'layered', ([straps, a, b, , disc, one]) =>
    layer(
      cut(solid(straps), stroke([a, b], 1.88)),
      cut(solid(disc), stroke(one, 2.19)),
      1.2
    )
  );
  add('playing-card', 'cutout', ([suit, card]) =>
    cut(solid(card), solid(suit, 0.51))
  );
  add('playing-cards', 'layered', ([suit, back, card]) =>
    layer(solid(back), cut(solid(card), solid(suit, 0.51)))
  );
  add('playing-cards-fan', 'layered', ([front, middle, back]) =>
    layer(layer(solid(back), solid(middle), 1.35), solid(front), 1.36)
  );
  add('podium', 'layered', ([one, sides, center]) =>
    union(stroke(one, 2.46), layer(solid(sides), solid(center), 1.5))
  );
  add('ribbon', 'cutout', ([hole, a, , b, body]) =>
    cut(solid(body), solid(hole, 0.58), stroke([a, b], 1.64))
  );
  add('rugby-ball', 'cutout', ([a, b, ball, seam, c]) =>
    cut(solid(ball), stroke([a, b, c, seam], 1.87))
  );
  add('sport-shoe', 'redrawn', ([, dash]) =>
    union(
      cut(
        'M1.24 20.02Q1.24 17.63 3.84 17.2C6.07 16.8 6.89 13.6 7.19 9.36Q7.29 7.87 8.73 7.4L12.33 6.27Q13.23 5.96 13.23 4.91V2.96Q13.23 1.3 14.84 1.3Q15.48 1.3 15.99 1.71L21.55 5.81C23.02 6.9 23.28 8.74 21.93 10.14L11.78 20.6H18A1.09 1.09 0 1 1 18 22.78H4.02Q1.24 22.78 1.24 20.02Z',
        stroke(
          [
            'M15.08 10.29L20.73 4.26',
            'M6.61 9.19L11.17 11.31',
            'M5.72 12.96L9.55 14.75',
          ],
          1.89
        )
      ),
      stroke(dash, 2.28)
    )
  );
  add('theater', 'redrawn', ([, , , , , , line, l, r]) =>
    union(
      solid([l, r, 'M2 2H10Q10 9 2 10Z', 'M22 2H14Q14 9 22 10Z']),
      stroke([line, 'M2 10Q4 12 4 15', 'M22 10Q20 12 20 15'], 2.25)
    )
  );
  add('trophy', 'redrawn', ([, , l, stand, cup, r]) =>
    union(
      solid([cup, 'M10 14H14V18Q17 18 17 22H7Q7 18 10 18Z']),
      stroke([l, r, stand], 2.19)
    )
  );
  add('venetian-mask', 'cutout', ([l, body, r]) =>
    cut(solid(body), stroke([l, r], 2.48))
  );
  add('volleyball', 'cutout', (p) =>
    cut(solid(p[5]), stroke(p.slice(0, 5), 1.91))
  );
  add('weight', 'layered', ([ring, body]) =>
    union(solid(body), stroke(ring, 2.29))
  );
  add('weight-tilde', 'cutout', ([, line]) =>
    cut(add.base('weight'), stroke(line, 2.19))
  );
  add('whistle', 'cutout', ([line, body]) =>
    cut(solid(body), stroke(line, 2.17))
  );
}
