import {
  box,
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../geometry/geometry.mjs';

export function controls(add) {
  add('activity', 'stroke', (p) => stroke(p, 2.75));
  add(
    'arrow-down arrow-up arrow-left arrow-right check chevron-down chevron-left chevron-right chevron-up minus plus x equal',
    'stroke',
    (p) => stroke(p, 3.2)
  );
  add(
    'chevrons-up-down move-right trending-down trending-up undo-2 external-link loader-circle refresh-cw rotate-ccw log-out',
    'stroke',
    (p) => stroke(p, 2.85)
  );
  add('ban', 'stroke', ([circle, slash]) =>
    union(stroke(circle, 2.95), stroke(slash, 3.2))
  );
  add(
    'barcode scan-barcode scan-text languages sliders-horizontal',
    'stroke',
    (p) => stroke(p, 2.45)
  );
  add('download upload', 'layered', ([shaft, tray, head]) =>
    union(stroke([shaft, head], 2.95), stroke(tray, 2.6))
  );
  add('ellipsis', 'silhouette', (p) => solid(p, 1.35));
  add('search', 'stroke', ([handle, lens]) =>
    union(stroke(handle, 3.4), stroke(lens, 2.9))
  );
  add('share', 'layered', ([shaft, head]) =>
    layer(box(3.25, 9.75, 17.5, 13, 2.9), stroke([shaft, head], 2.6), 1.9)
  );
  add('target', 'cutout', () =>
    union(
      cut(oval(12, 12, 10.9), oval(12, 12, 8.1)),
      stroke(oval(12, 12, 5.7), 2.15),
      oval(12, 12, 2.85)
    )
  );
  add('bell', 'silhouette', ([, body]) =>
    union(solid(body, 0.78), 'M9.25 19.55A2.75 2.75 0 0 0 14.75 19.55Z')
  );
  add('brain-circuit', 'cutout', (p) =>
    union(
      cut(
        solid(p[0]),
        stroke(
          [
            'M8.25 12.9Q11 12 11.85 9',
            'M5.5 4.6q.6 2 2.2 2.6',
            'M3 17q2 1.3 4 .4',
          ],
          1.75
        )
      ),
      stroke(p.slice(5, 9), 2.1),
      solid(p.slice(9), 1.26)
    )
  );
  add('bug', 'layered', ([, body, ...legs]) =>
    cut(
      union(
        solid(body, 0.8),
        stroke(legs.slice(0, -1), 2.25),
        oval(12, 6.3, 4, 3.75)
      ),
      stroke('M12 11v10', 1.75),
      stroke('M7.6 7.4h8.8', 1.5)
    )
  );
  add('camera', 'cutout', ([body]) =>
    cut(solid(body), stroke(oval(12, 13, 3.75), 1.9))
  );
  add(
    'circle square droplet heart moon shield message-circle message-square zap',
    'silhouette',
    ([face]) => solid(face, 0.75)
  );
  add(
    'circle-alert circle-check clock info shield-check triangle-alert',
    'cutout',
    ([face, ...lines]) => cut(solid(face, 0.7), stroke(lines, 2.35))
  );
  add('circle-user-round', 'redrawn', () =>
    cut(oval(12, 12, 10.65), oval(12, 9.45, 3.8), oval(12, 21.25, 6.4, 6.2))
  );
  add('copy', 'layered', ([face]) =>
    layer(box(1.4, 1.4, 15, 15, 2.65), solid(face), 1.7)
  );
  add(
    'credit-card flashlight panel-left-open panel-left-close panel-right-close panel-right-open',
    'cutout',
    (p, { name }) => {
      const body = name === 'flashlight' ? 1 : 0;
      return cut(
        solid(p[body]),
        stroke(
          p.filter((_, i) => i !== body),
          1.95
        )
      );
    }
  );
  add('crown', 'silhouette', ([top, base]) =>
    union(solid(top), stroke(base, 2.55))
  );
  add('eye', 'cutout', ([body]) =>
    cut(solid(body), stroke(oval(12, 12, 3.65), 2.1))
  );
  add('flag', 'silhouette', ([body]) =>
    union(solid(body.replace('M4 22', 'M4 15.53')), stroke('M4 6V22', 2.45))
  );
  add('gauge', 'redrawn', ([, body]) =>
    cut(
      solid(body + 'Z', 0.72),
      oval(12, 14, 1.95),
      stroke('M12 14l5.05-5.05', 2.15)
    )
  );
  add('globe', 'cutout', ([face, ...lines]) =>
    cut(solid(face), stroke(lines, 1.75))
  );
  add('image', 'cutout', ([frame, sun, ridge]) =>
    cut(solid(frame), sun, stroke(ridge, 1.9))
  );
  add('image-plus', 'layered', ([a, b, , ridge, sun]) =>
    layer(
      cut(box(2.35, 2.35, 19.3, 19.3, 2.65), sun, stroke(ridge, 1.85)),
      stroke([a, b], 2.4)
    )
  );
  add('images', 'layered', ([ridge, , , frame]) =>
    layer(
      box(1.35, 7.35, 15.3, 15.3, 2.65),
      cut(solid(frame), oval(13, 7, 1.65), stroke(ridge, 1.65))
    )
  );
  add('key-round', 'cutout', ([body]) =>
    cut(solid(body), oval(16.5, 7.5, 1.75))
  );
  add('keyboard', 'cutout', (p) =>
    cut(solid(p.at(-1)), stroke(p.slice(0, -1), 2.15))
  );
  add('layout-dashboard', 'silhouette', (p) => solid(p, 0.75));
  add('lightbulb', 'silhouette', ([bulb, ...base]) =>
    union(solid(bulb + 'Z', 0.75), stroke(base, 2.35))
  );
  add('lock', 'layered', ([body, handle]) =>
    union(solid(body), stroke(handle, 2.7))
  );
  add('mail', 'cutout', ([fold, body]) => cut(solid(body), stroke(fold, 1.95)));
  add('mail-check', 'layered', ([, fold, check]) =>
    layer(
      cut(box(1.35, 3.35, 21.3, 17.3, 2.65), stroke(fold, 1.95)),
      stroke(check, 2.5)
    )
  );
  add('map-pin settings', 'cutout', ([body, hole]) =>
    cut(solid(body, 0.75), solid(hole, 0.4))
  );
  add('monitor', 'layered', ([screen, ...base]) =>
    union(solid(screen), stroke(base, 2.45))
  );
  add('mouse-pointer-click', 'layered', (p) =>
    union(solid(p[4]), stroke(p.slice(0, 4), 2.35))
  );
  add('notebook-pen', 'layered', ([, a, b, c, d, pen]) =>
    layer(
      union(box(3.35, 1.35, 17.3, 21.3, 2.65), stroke([a, b, c, d], 2.25)),
      solid(pen, 0.65)
    )
  );
  add('octagon-x', 'cutout', ([a, face, b]) =>
    cut(solid(face), stroke([a, b], 2.45))
  );
  add('party-popper', 'layered', (p) =>
    union(
      cut(union(solid(p[0] + 'Z'), solid(p[8], 0.68)), solid(p[8], -0.72)),
      stroke(p.slice(1, 5), 2.65),
      stroke(p.slice(5, 8), 2.05)
    )
  );
  add('skip-forward', 'layered', ([bar, body]) =>
    union(stroke(bar, 2.95), solid(body))
  );
  add('sparkles', 'silhouette', ([body, a, b, dot]) =>
    union(solid(body, 0.8), stroke([a, b], 2.15), solid(dot, 0.55))
  );
  add('sun', 'silhouette', ([sun, ...rays]) =>
    union(solid(sun, 0.95), stroke(rays, 2.4))
  );
  add('sun-moon', 'layered', ([ray, moon, ...rays]) =>
    union(solid(moon), stroke([ray, ...rays], 2.4))
  );
  add('sunset', 'layered', (p) =>
    union(solid(p[7] + 'Z', 0.8), stroke(p.slice(0, 7), 2.35))
  );
  add('trash', 'layered', ([a, b, , lid, handle]) =>
    union(
      cut(
        'M4.3 8.15H19.7V20A2.7 2.7 0 0 1 17 22.7H7A2.7 2.7 0 0 1 4.3 20Z',
        stroke([a, b], 1.85)
      ),
      stroke([lid, handle], 2.1)
    )
  );
  add('user user-plus', 'layered', ([body, head, ...detail]) =>
    union(
      solid(body + 'Z', 0.8),
      solid(head, 0.8),
      ...(detail.length ? [stroke(detail, 2.4)] : [])
    )
  );
}
