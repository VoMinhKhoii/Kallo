import {
  box,
  cut,
  layer,
  oval,
  solid,
  splitBody,
  stroke,
  union,
} from '../geometry/geometry.mjs';

import { rupee } from './badges.mjs';

const disc = () => oval(12, 12, 10.7);
const tile = () => box(2.3, 2.3, 19.4, 19.4, 2.7);
const face = (icon) => (icon.name.startsWith('circle') ? disc() : tile());
const without = (p, i) => p.filter((_, k) => k !== i);

function symbol(p, icon) {
  const border = icon.node.findIndex(
    ([tag, a]) =>
      (tag === 'circle' && a.r === '10') || (tag === 'rect' && a.width === '18')
  );
  if (border === -1) throw new Error('Missing frame');
  const lines = without(p, border);
  const { name } = icon;
  if (/-(stop|square|star|play|bookmark)$/.test(name))
    return solid(lines, 0.45);
  if (name.endsWith('-dot')) return oval(12, 12, 2.24);
  if (name.endsWith('-percent'))
    return union(
      stroke(lines[0], 2.15),
      oval(8.63, 8.63, 1.43),
      oval(15.37, 15.37, 1.43)
    );
  if (name.endsWith('-divide'))
    return union(
      stroke('M7.8 12H16.2', 2.2),
      oval(12, 7.65, 1.42),
      oval(12, 16.35, 1.42)
    );
  if (name.endsWith('-ellipsis')) return stroke(lines, 2.8);
  if (name.endsWith('-pause'))
    return stroke(['M9.6 8.7v6.6', 'M14.4 8.7v6.6'], 2.65);
  if (
    /-(dollar-sign|pound-sterling|euro|power|code|activity|pi|m|sigma|pilcrow|radical)$/.test(
      name
    )
  )
    return stroke(lines, 1.95);
  return stroke(lines, 2.25);
}

export function frames(add) {
  const pair = (labels, method, paint) => {
    for (const base of ['circle', 'square'])
      add.group(base, labels, method, paint);
  };
  const inset = (p, i) => cut(face(i), symbol(p, i));
  pair(
    'arrow-down arrow-left arrow-right arrow-up chevron-down chevron-left chevron-right chevron-up divide dot equal minus parking pause percent play plus power slash star stop x',
    'cutout',
    inset
  );
  add.group(
    'circle',
    'dollar-sign ellipsis euro pound-sterling question-mark',
    'cutout',
    inset
  );
  add.group(
    'square',
    'activity arrow-down-left arrow-down-right arrow-up-left arrow-up-right asterisk bookmark chart-gantt check code dimensions exclamation-point function kanban library m menu pi pilcrow radical sigma square terminal text',
    'cutout',
    inset
  );
  pair('user', 'cutout', (_, i) =>
    cut(face(i), oval(12, 9.85, 3.35), box(6.6, 15.6, 10.8, 10, 2.6))
  );
  add('square-user-round', 'cutout', () =>
    cut(tile(), oval(12, 9.45, 3.8), oval(12, 21.25, 6.4, 6.2))
  );
  pair(
    'arrow-out-down-left arrow-out-up-left arrow-out-up-right arrow-out-down-right',
    'layered',
    (p, i) => layer(face(i), stroke(splitBody(p).details, 2.65))
  );
  pair('check-big', 'layered', ([, tick], icon) =>
    layer(face(icon), stroke(tick, 2.65), 1.75)
  );
  add('circle-gauge', 'cutout', () =>
    cut(disc(), oval(12, 12, 2.35), stroke('M12 12l6.6-6.6', 2.35))
  );
  add('circle-slash-2', 'layered', ([, slash]) =>
    layer(disc(), stroke(slash, 2.45))
  );
  add('circle-small circle-pile badge octagon', 'silhouette', (p) =>
    solid(p, 0.78)
  );
  add('badge-indian-rupee', 'cutout', () => cut(add.base('badge'), rupee()));
  add.group(
    'badge',
    'alert cent check dollar-sign euro info japanese-yen minus percent plus pound-sterling question-mark russian-ruble swiss-franc turkish-lira x',
    'cutout',
    (p, { name }) => {
      const { body, details } = splitBody(p);
      const width = /-(alert|check|info|minus|percent|plus|x)$/.test(name)
        ? 2.3
        : 1.82;
      return cut(solid(body), stroke(details, width));
    }
  );
  add('octagon-alert octagon-minus octagon-pause', 'cutout', (p) => {
    const { body, details } = splitBody(p);
    return cut(solid(body), stroke(details, 2.3));
  });
  add('square-arrow-right-enter square-arrow-right-exit', 'layered', ([a, b]) =>
    layer(tile(), stroke([a, b], 2.5))
  );
  add('square-pen square-mouse-pointer', 'layered', (p) =>
    layer(
      tile(),
      solid(
        p.find((d) => d.endsWith('z') || d.endsWith('Z')),
        0.7
      )
    )
  );
  add('square-round-corner', 'layered', ([corner]) =>
    union(cut(tile(), box(10.35, 0, 14, 13.65, 2.5)), stroke(corner, 2.45))
  );
  add('square-sparkles', 'layered', ([a, star, , b]) =>
    layer(cut(tile(), stroke([a, b], 2)), solid(star, 0.65))
  );
  add('square-stack', 'layered', () =>
    layer(
      layer(box(1.4, 1.4, 9.2, 9.2, 2.6), box(7.4, 7.4, 9.2, 9.2, 2.6)),
      box(13.4, 13.4, 9.2, 9.2, 2.6)
    )
  );
  add(
    'square-centerline-dashed-horizontal square-centerline-dashed-vertical square-split-horizontal square-split-vertical',
    'layered',
    (p, { name }) => {
      const dashed = name.includes('dashed');
      const sides = dashed ? p.slice(0, 2) : p.slice(1);
      return union(solid(sides), stroke(dashed ? p.slice(2) : p[0], 2.4));
    }
  );
  add(
    'circle-dashed circle-dashed-check square-dashed square-dashed-bottom square-dashed-bottom-code square-dashed-kanban square-dashed-plus square-dashed-text square-dashed-top-solid square-dashed-x square-dashed-x-corner',
    'stroke',
    (p) => stroke(p, 2.48)
  );
  add('circle-dot-dashed', 'layered', (p) =>
    union(stroke(p.slice(0, -1), 2.7), oval(12, 12, 2.65))
  );
  add('square-dashed-mouse-pointer', 'layered', ([pointer, ...dash]) =>
    union(solid(pointer), stroke(dash, 2.45))
  );
  add('clock-fading circle-fading-plus circle-fading-arrow-up', 'stroke', (p) =>
    stroke(p, 2.75)
  );
}
