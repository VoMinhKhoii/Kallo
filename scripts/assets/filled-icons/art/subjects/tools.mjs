import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';

export function toolsArt(add) {
  add('anvil', 'redrawn', ([horn, body, , , foot]) =>
    union(
      layer(solid(horn), solid(body), 1.28),
      layer(box(8.35, 9.5, 7.3, 9), solid(foot), 1.37)
    )
  );
  add('axe', 'layered', ([grip, blade]) =>
    layer(solid(grip, 0.76), solid(blade), 1.16)
  );
  add('bomb', 'layered', ([body, cap, spark]) =>
    union(solid([body, cap]), stroke(spark, 2.63))
  );
  add('broom', 'cutout', ([stick, brush, a, b]) =>
    cut(union(stroke(stick, 2.75), solid(brush)), stroke([a, b], 1.9))
  );
  add('broom-sparkles', 'layered', (p) =>
    union(add.base('broom'), stroke([p[0], p[1], p[4], p[5], p[6], p[8]], 2.15))
  );
  add('brush', 'cutout', ([line, tip, handle]) =>
    cut(solid([tip, handle]), stroke(line, 1.92))
  );
  add('brush-cleaning', 'layered', ([a, handle, brush, b]) =>
    layer(solid(handle), cut(solid(brush), stroke([a, b], 1.84)))
  );
  add('drafting-compass', 'layered', ([a, b, c, d, head]) =>
    union(stroke([a, b, c, d], 2.55), solid(head, 0.88))
  );
  add('drill', 'redrawn', ([foot, , chuck, bit]) =>
    layer(
      union(
        layer(
          union(solid(chuck, 0.72), stroke(bit, 2.44)),
          box(1.35, 1.35, 12.55, 9.28, 2.65),
          1.48
        ),
        'M4.5 9H13.64L12.58 13.68Q12.41 14.54 11.44 14.54H8.46L7.28 18H2.42Z'
      ),
      solid(foot),
      1.45
    )
  );
  add('eraser', 'cutout', ([body, seam]) =>
    cut(union(solid(body), stroke('M10 21H22', 2.31)), stroke(seam, 1.94))
  );
  add('fire-extinguisher', 'cutout', ([cap, seam, bar, hose, joint, body]) =>
    cut(
      union(solid([cap, body]), stroke([bar, hose, joint], 2.26)),
      stroke(seam, 1.93)
    )
  );
  add('gavel', 'redrawn', ([handle, l, , r]) =>
    layer(solid([handle, 'M8 8L14 2L22 10L16 16Z']), stroke([l, r], 2.48), 1.28)
  );
  add('gem', 'cutout', ([v, gem, line]) =>
    cut(solid(gem), stroke([v, line], 1.78))
  );
  add('hammer', 'layered', ([handle, face, body]) =>
    union(solid([handle, body]), stroke(face, 2.36))
  );
  add('hard-hat', 'redrawn', ([, , , rim]) =>
    layer(
      cut(
        union(
          box(9.35, 3.35, 5.3, 8, 1.65),
          solid('M4 15V12Q4 6 12 6Q20 6 20 12V15Z')
        ),
        stroke(['M10 4V10', 'M14 4V10'], 1.71)
      ),
      solid(rim)
    )
  );
  add('highlighter', 'layered', ([tip, body]) =>
    layer(solid(tip), solid(body))
  );
  add('hiking-stick', 'layered', ([stem, grip, tip]) =>
    cut(
      union(solid(grip), stroke([stem, tip], 2.46)),
      'M20.13 8.84L16.54 12.49Q15.43 13.62 16.36 14.46Q17.13 15.1 18.08 14.18Q20.25 12.15 20.13 8.84Z'
    )
  );
  add('magnet', 'cutout', ([a, body, b]) =>
    cut(solid(body), stroke([a, b], 1.96))
  );
  add('mop', 'layered', ([head, stick, cap]) =>
    layer(
      union(stroke(stick, 2.76), solid(cap)),
      solid(head.split('z')[0]),
      1.26
    )
  );
  add('mop-sparkles', 'layered', (p) =>
    union(add.base('mop'), stroke([p[2], ...p.slice(4, 8), p.at(-1)], 2.15))
  );
  add('newspaper', 'redrawn', ([a, b, , photo]) =>
    layer(
      box(1.35, 8.35, 8, 14.3, 2.65),
      cut(box(5.35, 1.35, 17.3, 21.3, 2.65), stroke([a, b], 2.06), photo)
    )
  );
  add('paint-bucket', 'cutout', ([handle, paint, drop, can]) =>
    cut(
      union(solid([drop, can]), stroke(handle, 2.23)),
      stroke([paint, 'M8.6 4.6L11 7'], 1.96)
    )
  );
  add('paint-roller', 'layered', ([roller, shaft, grip]) =>
    union(solid([roller, grip]), stroke(shaft, 2.29))
  );
  add('paintbrush', 'layered', ([mark, handle, brush]) =>
    layer(cut(solid(brush), stroke(mark, 1.79)), solid(handle), 1.29)
  );
  add('paintbrush-vertical', 'layered', ([a, b, brush, handle]) =>
    layer(cut(solid(brush), stroke([a, b], 1.84)), solid(handle))
  );
  add('palette', 'cutout', ([body, ...colors]) =>
    cut(solid(body), solid(colors, 1.04))
  );
  add('pen-line', 'layered', ([line, pen]) =>
    union(solid(pen, 0.89), stroke(line, 2.35))
  );
  add('pen-tool', 'layered', ([nib, handle, line, hole]) =>
    layer(cut(solid(nib), stroke(line, 1.81), solid(hole, 0.49)), solid(handle))
  );
  add('pencil-ruler', 'layered', ([l, a, b, r, pen, seam]) =>
    layer(
      cut(solid([l, r]), stroke([a, b], 1.87)),
      cut(solid(pen, 0.8), stroke(seam, 1.9)),
      1.31
    )
  );
  add('pencil-sparkles', 'layered', ([a, , b, , ...stars]) =>
    union(add.base('pencil'), stroke([a, b, ...stars], 2.16))
  );
  add('pickaxe', 'layered', ([handle, l, r, head]) =>
    layer(solid(handle), solid([l, r, head]), 1.07)
  );
  add('pocket-knife', 'layered', ([l, a, b, body, r]) =>
    layer(solid([l, r]), cut(solid(body), stroke([a, b], 2.28)))
  );
  add('presentation', 'layered', ([rim, screen, legs]) =>
    union(solid(screen), stroke([rim, legs], 2.42))
  );
  add('radius', 'layered', ([arc, a, line, b]) =>
    union(solid([a, b], 0.86), stroke([line, arc], 2.46))
  );
  add('ruler scratch-blocks', 'cutout', ([body, ...lines]) =>
    cut(solid(body), stroke(lines, 1.94))
  );
  add('ruler-dimension-line', 'cutout', ([a, b, c, l, h, r, d, body]) =>
    union(stroke([l, h, r], 2.19), cut(solid(body), stroke([a, b, c, d], 1.81)))
  );
  add('scale', 'layered', ([stem, l, beam, r, foot]) =>
    union(solid([l, r]), stroke([stem, beam, foot], 2.45))
  );
  add('scale-3d', 'layered', ([a, b, l, r]) =>
    union(solid([l, r], 0.84), stroke([a, b], 2.41))
  );
  add('scissors', 'redrawn', ([l, a, b, r, c]) =>
    cut(
      union(solid([l, r], 0.96), stroke([a, b, c], 2.76)),
      oval(6, 6, 1.42),
      oval(6, 18, 1.42)
    )
  );
  add('scissors-line-dashed', 'layered', ([a, l, b, r, ...lines]) =>
    union(solid([l, r], 0.83), stroke([a, b, ...lines], 2.36))
  );
  add('screw', 'cutout', ([a, b, body, head, c]) =>
    cut(solid([head, body]), stroke([a, b, c], 1.76))
  );
  add('shovel', 'layered', ([handle, blade, shaft]) =>
    union(solid([handle, blade]), stroke(shaft, 2.8))
  );
  add('shredder', 'cutout', ([page, fold, ...lines]) =>
    cut(union(solid(page), stroke(lines, 2.21)), stroke(fold, 1.8))
  );
  add('slice', 'silhouette', ([blade]) => solid(blade, 0.88));
  add('spool', 'redrawn', () =>
    cut(
      union(
        box(2.35, 2.35, 19.3, 5.3, 2.65),
        box(2.35, 16.35, 19.3, 5.3, 2.65),
        box(6.35, 5, 11.3, 14)
      ),
      stroke(['M5 11L20 6.5', 'M4 17.35L19 12.9'], 1.89)
    )
  );
  add('spray-can', 'cutout', (p) =>
    cut(
      union(stroke(p.slice(0, 6), 2.39), solid(p.slice(6, 8))),
      stroke(p.slice(8), 1.74)
    )
  );
  add('swatch-book', 'layered', ([front, back, hole, middle]) =>
    layer(
      layer(solid(back), solid(middle)),
      cut(solid(front), stroke(hole, 2.58))
    )
  );
  add('sword', 'layered', ([guard, hilt, grip, blade]) =>
    union(solid(blade), stroke([guard, hilt, grip], 2.58))
  );
  add('swords', 'redrawn', () =>
    layer(
      union(
        solid('M3 3H7L17 14L14 17L3 6Z'),
        stroke(['M13 19L19 13', 'M15 15L20 20', 'M19 21L21 19'], 2.46)
      ),
      add.base('sword'),
      1.42
    )
  );
  add('telescope', 'layered', ([body, , a, lens, line, b, hinge]) =>
    layer(
      union(
        cut(solid(body), stroke(line, 1.72)),
        solid(hinge),
        stroke([a, b], 2.32)
      ),
      solid(lens),
      1.22
    )
  );
  add('tool-case', 'layered', ([handle, l, r, pouch]) =>
    layer(
      layer(solid(l + 'L16 10Z'), solid(r), 1.27),
      cut(solid(pouch), stroke(handle, 2.08))
    )
  );
  add('toolbox', 'cutout', ([a, handle, body, line, b]) =>
    cut(union(solid(body), stroke(handle, 2.17)), stroke([a, b, line], 1.89))
  );
  add('toy-brick', 'layered', ([block, l, r]) =>
    layer(solid([l, r], 0.83), solid(block), 1.4)
  );
  add('wand', 'stroke', (p) => union(stroke(p, 2.3), stroke(p[7], 3.17)));
  add('wand-sparkles', 'cutout', ([body, seam, ...sparkles]) =>
    union(stroke(sparkles, 2.24), cut(solid(body), stroke(seam, 1.75)))
  );
}
