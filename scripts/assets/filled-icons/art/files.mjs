import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../geometry/geometry.mjs';
import { gear, keyBadge, timepiece } from './badges.mjs';

function page() {
  return union(
    'M6 1.35H13.25V6.95Q13.25 8.85 15.15 8.85H20.65V20A2.65 2.65 0 0 1 18 22.65H6A2.65 2.65 0 0 1 3.35 20V4A2.65 2.65 0 0 1 6 1.35Z',
    'M15 1.75V6.4Q15 7.1 15.7 7.1H20.3Z'
  );
}

function sticker(p, index = 2) {
  return layer(page(), stroke(p.slice(index), 2.15));
}

export function files(add) {
  const group = (names, method, paint) =>
    add.group('file', names, method, paint);
  add('file', 'cutout', page);
  group(
    'axis-3d braces chart-column chart-column-increasing chart-line check code down minus plus search sliders spreadsheet terminal text type up x',
    'cutout',
    (p) => cut(page(), stroke(p.slice(2), 1.87))
  );
  group('exclamation-point', 'cutout', () =>
    cut(page(), stroke('M11.65 9.55V13.3', 2.25), oval(11.65, 17.6, 1.35))
  );
  group('signal', 'cutout', () =>
    cut(
      page(),
      oval(7.62, 16.1, 1.5),
      stroke(
        [
          'M11.43 14Q13.03 16.1 11.43 18.2',
          'M15.58 12.62Q18.41 16.1 15.58 19.58',
        ],
        2.12
      )
    )
  );
  group('question-mark diff', 'cutout', ([paper, ...marks]) =>
    cut(solid(paper), stroke(marks, 2))
  );
  group(
    'check-corner input minus-corner output plus-corner symlink x-corner',
    'layered',
    (p) => sticker(p)
  );
  group('braces-corner code-corner digit type-corner', 'layered', (p) =>
    union(cut(page(), box(0, 13, 15.9, 12, 3)), stroke(p.slice(2), 1.93))
  );
  group('image', 'cutout', ([, , sun, ridge]) =>
    cut(page(), sun, stroke(ridge, 1.8))
  );
  group('play', 'cutout', (p) => cut(page(), solid(p[2], 0.55)));
  group('user', 'cutout', () =>
    cut(page(), oval(12, 13.85, 2.95), oval(12, 22.5, 4.65, 4.15))
  );
  group('heart pen', 'layered', (p) => layer(page(), solid(p[2])));
  group('clock', 'layered', (p) => layer(page(), timepiece(8, 16, 6.6, p[2])));
  group('pen-line', 'layered', (p) =>
    layer(cut(page(), stroke('M7.75 18H10', 1.9)), solid(p[0]))
  );
  group('archive', 'layered', () =>
    layer(
      cut(page(), stroke(['M8 6V7', 'M8 11V12'], 2.2)),
      union(stroke('M8 16v2', 2.3), oval(8, 20, 2.9))
    )
  );
  group('badge', 'layered', (p) =>
    layer(page(), union(solid(p[2], 0.5), solid(p[3], 0.8)))
  );
  group('chart-pie', 'layered', () =>
    layer(
      page(),
      union(
        cut(oval(7.45, 16.5, 6.35), box(6.75, 9, 9, 8.3, 0.4)),
        'M8.35 9.6A6.25 6.25 0 0 1 14.6 15.85H8.35Z'
      )
    )
  );
  group('box', 'layered', (p) =>
    layer(page(), cut(solid(p[3]), stroke([p[2], p[4]], 1.4)))
  );
  group('headphone', 'layered', (p) =>
    union(
      cut(page(), box(0, 7.5, 16.65, 16, 7.3)),
      stroke(p[2], 2.15),
      box(1, 16, 5.85, 6.85, 2.8),
      box(9.15, 16, 5.85, 6.85, 2.8)
    )
  );
  group('key', 'layered', () => keyBadge(page(), 4.65, 19.35, 0.58));
  group('music', 'layered', (p) =>
    layer(page(), union(stroke(p[2], 2.1), solid(p[3], 0.85)))
  );
  group('cog', 'layered', () => layer(page(), gear(7, 18)));
  group('lock', 'layered', ([, , handle, body]) =>
    layer(page(), union(stroke(handle, 2.05), solid(body, 0.85)))
  );
  group('video-camera', 'layered', () =>
    union(
      cut(page(), box(0, 13, 16.5, 11, 2.5)),
      box(1.7, 14.65, 7.65, 8, 1.9),
      'M11 17.15L14 15.36Q14.85 14.9 14.85 15.88V21.42Q14.85 22.4 14 21.94L11 20.15Z'
    )
  );
  group('volume', 'layered', () =>
    union(
      cut(page(), box(-1, 11.15, 17.35, 14, 5.3)),
      'M2.42 15.72H4.5L7.29 13.43Q8.64 12.31 8.64 14.1V21.64Q8.64 23.52 7.29 22.36L4.5 20.08H2.42Q1.34 20.08 1.34 19V16.8Q1.34 15.72 2.42 15.72Z',
      stroke('M11.7 14.57Q14.94 17.9 11.7 21.23', 2.34)
    )
  );
  group('scan', 'layered', (p) =>
    union(cut(page(), box(11.2, 11.25, 12, 12, 4.65)), stroke(p.slice(2), 2.15))
  );
  group('search-corner', 'layered', (p) =>
    union(cut(page(), oval(16, 17, 5.75)), stroke(p.slice(2), 2.25))
  );
  group('stack', 'layered', (p) =>
    layer(
      layer(
        box(2.35, 11.35, 9.3, 11.3, 1.65),
        box(7.35, 6.35, 9.3, 11.3, 1.65)
      ),
      solid(p[2])
    )
  );
  add('files', 'layered', () =>
    layer(
      box(2.35, 6.35, 13.3, 16.3, 2.65),
      union(
        'M11 1.35H14.2V7Q14.2 8.8 16 8.8H21.65V15Q21.65 17.65 19 17.65H11Q8.35 17.65 8.35 15V4Q8.35 1.35 11 1.35Z',
        'M15.95 1.75V7.05H21.25Z'
      )
    )
  );
}
