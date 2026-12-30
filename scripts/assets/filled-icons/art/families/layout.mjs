import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear } from '../badges.mjs';

function blocks(p, { node }, width = 2.35, spread = 0.65) {
  return union(
    p.map((d, i) =>
      ['rect', 'circle'].includes(node[i][0])
        ? solid(d, spread)
        : stroke(d, width)
    )
  );
}

function frame(p, { node }) {
  const i = node.findIndex(([tag]) => tag === 'rect');
  return cut(
    solid(p[i]),
    stroke(
      p.filter((_, j) => j !== i),
      1.88
    )
  );
}

export function layout(add) {
  for (const axis of ['horizontal', 'vertical']) {
    add.group(
      'align-' + axis,
      'distribute-center distribute-end distribute-start justify-center justify-end justify-start space-around space-between',
      'layered',
      blocks
    );
    add.group('between-' + axis, 'end start', 'layered', blocks);
  }
  add(
    'align-end-horizontal align-end-vertical align-start-horizontal align-start-vertical',
    'layered',
    blocks
  );
  add(
    'gallery-horizontal gallery-horizontal-end gallery-vertical gallery-vertical-end gallery-thumbnails layout-arrow-down layout-arrow-right layout-list',
    'layered',
    blocks
  );
  add(
    'layout-freeform layout-grid layout-grid-circles layout-panel-left layout-panel-top layout-template stretch-horizontal stretch-vertical',
    'silhouette',
    (p) => solid(p, 0.73)
  );
  add(
    'app-window app-window-mac sheet table table-2 table-cells-merge table-cells-split table-properties columns-2 columns-3 columns-4 rows-2 rows-3 rows-4 grid-2x2 grid-3x2 grid-3x3 panels-left-bottom panels-right-bottom panels-top-left proportions',
    'cutout',
    frame
  );
  add.group(
    'panel',
    'bottom bottom-close bottom-dashed bottom-open left left-dashed left-right-dashed right right-dashed top top-bottom-dashed top-close top-dashed top-open',
    'cutout',
    frame
  );
  add('columns-3-cog', 'layered', () =>
    layer(add.base('columns-3'), gear(18, 18))
  );
  add.group('grid-2x2', 'check plus x', 'layered', ([, ...symbol]) =>
    union(cut(add.base('grid-2x2'), box(12, 12, 12, 12)), stroke(symbol, 2.4))
  );
  add(
    'triangles-centerline-dashed-horizontal triangles-centerline-dashed-vertical',
    'layered',
    (p) => union(stroke(p.slice(0, 4), 2.45), solid(p.slice(4)))
  );
  add('component', 'silhouette', (p) => solid(p, 0.55));
  add('combine', 'layered', (p) =>
    union(solid(p.slice(4), 0.5), stroke(p.slice(0, 4), 2.15))
  );
  add('bring-to-front', 'layered', (p) =>
    layer(
      union(box(1.35, 1.35, 9.3, 9.3, 2.65), box(13.35, 13.35, 9.3, 9.3, 2.65)),
      solid(p[0])
    )
  );
  add('send-to-back', 'layered', ([a, b]) =>
    layer(box(6.35, 6.35, 11.3, 11.3, 2.65), solid([a, b]))
  );
  add('ungroup', 'layered', ([a, b]) => layer(solid(b), solid(a)));
  add('ratio', 'redrawn', () =>
    union(
      box(5.35, 1.35, 13.3, 4.12, 1.85),
      box(5.35, 18.53, 13.3, 4.12, 1.85),
      box(1.35, 5.35, 4.12, 13.3, 1.85),
      box(18.53, 5.35, 4.12, 13.3, 1.85),
      box(7.11, 7.11, 9.78, 9.78, 1.35)
    )
  );
  add('group', 'layered', (p) =>
    union(
      stroke(p.slice(0, 4), 2.25),
      layer(solid(p[4], 0.35), solid(p[5], 0.35), 1.3)
    )
  );
  add('squares-exclude', 'redrawn', () => {
    const a = box(1.35, 1.35, 15.3, 15.3, 2.65);
    const b = box(7.35, 7.35, 15.3, 15.3, 2.65);
    return union(cut(a, solid(b, 0.75)), cut(b, solid(a, 0.75)));
  });
  add('squares-intersect squares-subtract', 'layered', (p) =>
    union(p.map((d) => (/z$/i.test(d) ? solid(d) : stroke(d, 2.35))))
  );
  add('focus fullscreen scan-square scan-qr-code', 'layered', blocks);
  add('scan-heart', 'layered', (p) =>
    union(stroke(p.slice(0, 4), 2.4), solid(p[4]))
  );
  add('scan-search', 'stroke', (p) => stroke(p, 2.55));
  add('scan-eye view', 'cutout', (p) =>
    union(stroke(p.slice(0, -2), 2.4), cut(solid(p.at(-1)), oval(12, 12, 2.05)))
  );
  add('scan-box', 'cutout', (p) =>
    union(
      stroke(p.slice(1, 5), 2.4),
      cut(solid(p[6]), stroke([p[0], p[5]], 1.45))
    )
  );
  add(
    'zoom-in zoom-out search-alert search-check search-code search-slash search-x',
    'cutout',
    (p, { node }) => {
      const marks = p.filter(
        (d, i) =>
          node[i][0] !== 'circle' && !d.toLowerCase().startsWith('m21 21')
      );
      return union(
        cut(oval(11, 11, 8.75), stroke(marks, 2.05)),
        stroke('M16.5 16.5L21 21', 3.1)
      );
    }
  );
  add('qr-code', 'layered', ([a, b, c, ...marks]) =>
    union(solid([a, b], 0.55), stroke(c, 2.3), stroke(marks, 2.4))
  );
  add('chart-area', 'layered', ([axis, body]) =>
    union(stroke(axis, 2.35), solid(body))
  );
  add('chart-bar-big chart-column-big chart-candlestick', 'layered', (p, i) =>
    blocks(p, i, 2.25, 0.5)
  );
  add('chart-network', 'redrawn', ([, , , axes]) =>
    union(
      stroke(axes, 2.35),
      stroke('M21.45 2.94L10.79 5.19L18.26 11.6L9.21 14.38', 1.85),
      oval(10.79, 5.19, 2.99),
      oval(18.26, 11.6, 2.99),
      oval(9.21, 14.38, 2.99)
    )
  );
  add(
    'chart-column-stacked chart-bar-stacked',
    'cutout',
    ([a, b, axis, c, d]) =>
      union(stroke(axis, 2.35), cut(solid([c, d]), stroke([a, b], 1.75)))
  );
  add('chart-scatter', 'layered', (p) =>
    union(stroke(p.at(-1), 2.35), solid(p.slice(0, -1), 1.22))
  );
  add('chart-pie', 'redrawn', () =>
    union(
      cut(oval(11.7, 12.3, 10.35), box(10.8, 0.5, 13, 12.7, 1.5)),
      'M12.65 1.4A10 10 0 0 1 22.65 11.4H13.65Q12.65 11.4 12.65 10.4Z'
    )
  );
  add.group('dice', '1 2 3 4 5 6', 'cutout', ([tile, ...pips]) =>
    cut(solid(tile), stroke(pips, pips.length > 5 ? 2.62 : 3.05))
  );
  add('dices', 'layered', ([front, back, a, b, c, d]) =>
    cut(layer(solid(back), solid(front)), stroke([a, b, c, d], 2.45))
  );
  add.group(
    'git',
    'branch branch-minus commit-horizontal commit-vertical compare compare-arrows fork graph merge merge-conflict pull-request pull-request-arrow pull-request-closed pull-request-create pull-request-create-arrow pull-request-draft',
    'layered',
    blocks
  );
  add('git-branch-plus', 'layered', ([a, b, c, ...lines]) =>
    union(stroke([a, ...lines], 2.35), solid([b, c]))
  );
  add('vector-polygon vector-square network waypoints', 'layered', blocks);
  add('database', 'redrawn', () =>
    cut(
      union(
        oval(12, 5, 9.7, 3.65),
        box(2.3, 5, 19.4, 14),
        oval(12, 19, 9.7, 3.65)
      ),
      stroke(
        ['M2 5.45C2 10.2 22 10.2 22 5.45', 'M2 12.25C2 17 22 17 22 12.25'],
        1.8
      )
    )
  );
  add.overlay('database', {
    'arrow-down': [0, 2],
    'arrow-up': [0, 2],
    check: [0],
    minus: [1],
    plus: [0, 2],
    x: [0, 3],
    zap: [3],
  });
  add('database-backup database-search', 'layered', (p, { name }) =>
    union(
      cut(
        add.base('database'),
        oval(17.5, 17.65, name === 'database-search' ? 5.95 : 7.75)
      ),
      stroke(name === 'database-search' ? [p[1], p[4]] : p.slice(4), 2.1)
    )
  );
}
