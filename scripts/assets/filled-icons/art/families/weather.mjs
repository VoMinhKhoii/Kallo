import {
  cut,
  layer,
  oval,
  solid,
  stroke,
  union,
} from '../../geometry/geometry.mjs';
import { gear } from '../badges.mjs';

const highCloud =
  'M7.65 16.55a7.15 7.15 0 1 1 8-8.85H18a4.425 4.425 0 1 1 0 8.85Z';
const rainCloud = 'M7 14.45a6.35 6.35 0 1 1 8.65-7H19a3.5 3.5 0 1 1 0 7Z';
const smallCloud =
  'M6.5 20.8a5.35 5.35 0 1 1 5.55-6.55H13a3.275 3.275 0 0 1 0 6.55Z';

export function weather(add) {
  const marks = {
    alert: [0, 1],
    lightning: [1],
    download: [0, 1],
    upload: [0, 2],
    check: [0],
  };
  for (const [name, parts] of Object.entries(marks)) {
    add('cloud-' + name, 'layered', (p) =>
      layer(
        highCloud,
        stroke(
          parts.map((i) => p[i]),
          2.45
        )
      )
    );
  }
  add('cloud-cog', 'layered', () => layer(highCloud, gear(12, 17)));
  add('cloud-backup cloud-sync', 'layered', (p, { name }) =>
    union(
      cut(highCloud, oval(12, 16, 7.45)),
      stroke(
        name === 'cloud-sync' ? [p[0], p[1], p[3], p[4]] : p.slice(1),
        2.15
      )
    )
  );
  add.group(
    'cloud',
    'drizzle rain rain-wind hail snow fog',
    'layered',
    ([, ...rain], { name }) =>
      layer(rainCloud, stroke(rain, name === 'cloud-snow' ? 2.68 : 2.28), 1.4)
  );
  add.group(
    'cloud',
    'moon moon-rain sun sun-rain',
    'layered',
    (p, { name }) => {
      const sky = name.includes('moon')
        ? solid(p[1], 0.8)
        : union(oval(12, 12, 4.65), stroke(p.slice(0, 4), 2.3));
      if (!name.endsWith('rain'))
        return layer(sky, solid(name.includes('moon') ? p[0] : p[5]));
      return layer(
        layer(sky, smallCloud),
        stroke(['M6.6 18.8v2.2', 'M10.9 19.9v2.1'], 2.25),
        1.3
      );
    }
  );
  add('cloudy', 'layered', ([front, back]) =>
    layer(solid(back, 0.85), solid(front))
  );
  add('sunrise', 'layered', (p) =>
    union(stroke(p.slice(0, 7), 2.4), solid(p[7]))
  );
  add('sun-medium sun-dim', 'layered', ([disc, ...rays]) =>
    union(solid(disc, 0.9), stroke(rays, 2.5))
  );
  add('sun-snow', 'layered', ([a, b, sun, ...snow]) =>
    union(stroke([a, b, ...snow], 2.13), solid(sun, 0.92))
  );
  add('thermometer-snowflake', 'layered', (p) =>
    union(
      solid(p[4]),
      stroke(
        p.filter((_, i) => i !== 4),
        2.17
      )
    )
  );
  add('thermometer-sun', 'layered', ([a, , b, t, c, d]) =>
    union(
      solid(t),
      stroke([a, b, c, d], 2.22),
      'M12 7.45A4.55 4.55 0 0 0 12 16.55Z'
    )
  );
  add('rainbow tornado', 'stroke', (p) => stroke(p, 2.55));
  add('umbrella', 'layered', ([stem, tip, canopy]) =>
    union(stroke([stem, tip], 2.5), solid(canopy))
  );
  add('eclipse', 'cutout', ([circle, arc]) =>
    cut(solid(circle), stroke(arc, 2.15))
  );
  add('droplets', 'layered', ([front, back]) =>
    layer(solid(back + 'L9 13Z'), solid(front))
  );
}
